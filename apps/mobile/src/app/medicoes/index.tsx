import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cartao } from '@/components/formulario';
import { Botao, Carregando, Chip, FaixaDeErro, Vazio } from '@/components/ui';
import { cores, espaco, tipo } from '@/constants/tema';
import { listarMedicoes, Medicao, mensagemDaFalha } from '@/lib/api';
import { formatarDataHora } from '@/lib/datas';

const PERIODOS: { rotulo: string; dias: number | null }[] = [
  { rotulo: '30 dias', dias: 30 },
  { rotulo: '90 dias', dias: 90 },
  { rotulo: '1 ano', dias: 365 },
  { rotulo: 'Tudo', dias: null },
];

/**
 * Evolução das medições por período (Indicadores → ListIndicatorsUseCase):
 * um cartão por tipo, da mais recente para a mais antiga, com a variação em
 * relação à anterior.
 */
export default function MedicoesScreen() {
  const router = useRouter();
  const margens = useSafeAreaInsets();
  const [periodo, setPeriodo] = useState(PERIODOS[1]);
  const [medicoes, setMedicoes] = useState<Medicao[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const de = periodo.dias ? new Date(Date.now() - periodo.dias * 86_400_000).toISOString() : undefined;
      setMedicoes(await listarMedicoes({ de }));
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
    }
  }, [periodo]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  const porTipo = new Map<string, Medicao[]>();
  for (const medicao of [...(medicoes ?? [])].sort((a, b) => b.medidaEm.localeCompare(a.medidaEm))) {
    porTipo.set(medicao.tipo, [...(porTipo.get(medicao.tipo) ?? []), medicao]);
  }

  return (
    <ScrollView contentContainerStyle={[estilos.tela, { paddingBottom: margens.bottom + 32 }]}>
      <Botao titulo="Registrar medição" icone="add" onPress={() => router.push('/medicoes/nova')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PERIODOS.map((opcao) => (
          <Chip key={opcao.rotulo} rotulo={opcao.rotulo} escolhido={periodo === opcao} onPress={() => setPeriodo(opcao)} />
        ))}
      </View>
      <FaixaDeErro mensagem={erro} aoTentarDeNovo={() => void carregar()} />

      {!medicoes && !erro ? (
        <Carregando />
      ) : porTipo.size === 0 && medicoes ? (
        <Vazio icone="pulse-outline" titulo="Nenhuma medição no período" texto="Peso, pressão, glicemia e outras medições aparecem aqui." />
      ) : (
        [...porTipo.entries()].map(([nome, lista]) => (
          <View key={nome} style={{ gap: 8 }}>
            <Text style={[tipo.titulo2, { color: cores.tinta }]}>{nome}</Text>
            <Cartao>
              {lista.map((medicao, indice) => {
                const anterior = lista[indice + 1];
                const variacao = anterior ? medicao.valor - anterior.valor : null;
                return (
                  <View key={medicao.id} style={[estilos.linha, indice > 0 && estilos.divisoria]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[tipo.corpoForte, { color: cores.tinta }]}>
                        {formatarNumero(medicao.valor)} {medicao.unidade}
                      </Text>
                      <Text style={[tipo.legenda, { color: cores.suave }]}>{formatarDataHora(medicao.medidaEm)}</Text>
                    </View>
                    {variacao !== null && variacao !== 0 ? (
                      <Text style={[tipo.legenda, { color: cores.suave }]}>
                        {variacao > 0 ? '▲' : '▼'} {formatarNumero(Math.abs(variacao))}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </Cartao>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function formatarNumero(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

const estilos = StyleSheet.create({
  tela: { padding: espaco.tela, paddingTop: 4, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  divisoria: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.linha },
});
