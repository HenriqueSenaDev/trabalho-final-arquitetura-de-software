import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CampoDeInstante, Cartao, instanteDosCampos, ValorDoInstante } from '@/components/formulario';
import { Botao, Carregando, FaixaDeErro, Folha, Vazio } from '@/components/ui';
import { cores, espaco, tipo } from '@/constants/tema';
import { cancelarLembrete, Lembrete, listarLembretes, mensagemDaFalha, reagendarLembrete } from '@/lib/api';
import { descreverAntecedencia, diaEHora, instante } from '@/lib/datas';
import { recado } from '@/lib/recado';

const ORIGEM: Record<Lembrete['origem'], string> = {
  CONSULTA: 'Aviso de consulta',
  TRATAMENTO: 'Doses do tratamento',
  AVULSO: 'Lembrete avulso',
};

/**
 * Lembretes do titular (Lembretes → ListReminders). Os avulsos se reagendam
 * e se cancelam aqui (Reschedule/CancelReminderUseCase); os de consulta e de
 * tratamento mudam pela própria consulta ou tratamento.
 */
export default function LembretesScreen() {
  const router = useRouter();
  const margens = useSafeAreaInsets();
  const [lembretes, setLembretes] = useState<Lembrete[] | null>(null);
  const [erro, setErro] = useState('');
  const [reagendando, setReagendando] = useState<Lembrete | null>(null);
  const [cancelando, setCancelando] = useState<Lembrete | null>(null);
  const [novoInicio, setNovoInicio] = useState<ValorDoInstante>(instanteDosCampos(null));
  const [erroDaFolha, setErroDaFolha] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setLembretes(await listarLembretes());
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  async function executar(acao: () => Promise<unknown>, mensagem: string) {
    setOcupado(true);
    setErroDaFolha('');
    try {
      await acao();
      setReagendando(null);
      setCancelando(null);
      recado.mostrar(mensagem);
      await carregar();
    } catch (falha) {
      setErroDaFolha(mensagemDaFalha(falha));
    } finally {
      setOcupado(false);
    }
  }

  const ordenados = [...(lembretes ?? [])].sort(
    (a, b) => Number(b.ativo) - Number(a.ativo) || a.inicio.localeCompare(b.inicio),
  );

  return (
    <ScrollView contentContainerStyle={[estilos.tela, { paddingBottom: margens.bottom + 32 }]}>
      <Botao titulo="Novo lembrete" icone="add" onPress={() => router.push('/lembretes/novo')} />
      <FaixaDeErro mensagem={erro} aoTentarDeNovo={() => void carregar()} />

      {!lembretes && !erro ? (
        <Carregando />
      ) : ordenados.length === 0 && lembretes ? (
        <Vazio icone="notifications-outline" titulo="Nenhum lembrete" texto="Avisos de consultas, doses e lembretes avulsos aparecem aqui." />
      ) : (
        <Cartao>
          {ordenados.map((lembrete, indice) => (
            <View key={lembrete.id} style={[estilos.linha, indice > 0 && estilos.divisoria, !lembrete.ativo && { opacity: 0.55 }]}>
              <Ionicons
                name={lembrete.ativo ? 'notifications-outline' : 'notifications-off-outline'}
                size={20}
                color={lembrete.ativo ? cores.primaria : cores.suave}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[tipo.corpoForte, { color: cores.tinta }]}>{lembrete.titulo}</Text>
                <Text style={[tipo.legenda, { color: cores.suave }]}>
                  {ORIGEM[lembrete.origem]} · {descrever(lembrete)}
                </Text>
                {lembrete.ativo && lembrete.origem === 'AVULSO' ? (
                  <View style={estilos.acoes}>
                    <Botao
                      titulo="Reagendar"
                      compacto
                      variante="secundaria"
                      onPress={() => {
                        setNovoInicio(instanteDosCampos(lembrete.inicio));
                        setErroDaFolha('');
                        setReagendando(lembrete);
                      }}
                    />
                    <Botao
                      titulo="Cancelar"
                      compacto
                      variante="perigo"
                      onPress={() => {
                        setErroDaFolha('');
                        setCancelando(lembrete);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          ))}
        </Cartao>
      )}

      <Folha aberta={!!reagendando} aoFechar={() => setReagendando(null)} titulo="Reagendar lembrete">
        <CampoDeInstante rotulo="Novo início" valor={novoInicio} aoMudar={setNovoInicio} />
        <FaixaDeErro mensagem={erroDaFolha} />
        <Botao
          titulo="Reagendar"
          ocupado={ocupado}
          onPress={() => {
            const inicio = instante(novoInicio.data, novoInicio.hora);
            if (!inicio || !reagendando) return setErroDaFolha('Confira a data e a hora.');
            void executar(() => reagendarLembrete(reagendando.id, inicio), 'Lembrete reagendado');
          }}
        />
        <Botao titulo="Voltar" variante="texto" onPress={() => setReagendando(null)} />
      </Folha>

      <Folha
        aberta={!!cancelando}
        aoFechar={() => setCancelando(null)}
        titulo="Cancelar lembrete?"
        texto="Os avisos que ainda não saíram deixam de ser enviados."
      >
        <FaixaDeErro mensagem={erroDaFolha} />
        <Botao
          titulo="Cancelar lembrete"
          variante="perigo"
          ocupado={ocupado}
          onPress={() => cancelando && void executar(() => cancelarLembrete(cancelando.id), 'Lembrete cancelado')}
        />
        <Botao titulo="Voltar" variante="texto" onPress={() => setCancelando(null)} />
      </Folha>
    </ScrollView>
  );
}

function descrever(lembrete: Lembrete): string {
  if (!lembrete.ativo) return 'cancelado';
  if (!lembrete.periodico || !lembrete.intervaloMinutos) return diaEHora(lembrete.inicio);
  const termino = lembrete.termino ? `, até ${diaEHora(lembrete.termino)}` : '';
  return `a cada ${descreverAntecedencia(lembrete.intervaloMinutos).replace(/ antes$/, '')}, desde ${diaEHora(lembrete.inicio)}${termino}`;
}

const estilos = StyleSheet.create({
  tela: { padding: espaco.tela, paddingTop: 4, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 16 },
  divisoria: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.linha },
  acoes: { flexDirection: 'row', gap: 8, marginTop: 8 },
});
