import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Botao, Carregando, FaixaDeErro, Vazio } from '@/components/ui';
import { cores, espaco, raio, semContornoNaWeb, tipo, translucida } from '@/constants/tema';
import {
  carregarLinhaDoTempo,
  ItemDaLinhaDoTempo,
  mensagemDaFalha,
  PaginaLinhaDoTempo,
} from '@/lib/api';
import {
  diaDaSemanaCurto,
  diaDoMes,
  formatarHora,
  mesCurto,
  nomeDoMes,
  quando,
} from '@/lib/datas';
import { juntarPaginas } from '@/lib/linha-do-tempo';

type Aba = 'proximas' | 'realizadas';

/**
 * Gerência das consultas: lista as marcadas e as realizadas (a mesma
 * leitura da linha do tempo, filtrada por CONSULTA), busca por especialidade
 * ou local e abre o detalhe, de onde se edita e exclui. "Nova" registra.
 */
export default function ConsultasScreen() {
  const router = useRouter();
  const margens = useSafeAreaInsets();
  const [pagina, setPagina] = useState<PaginaLinhaDoTempo | null>(null);
  const [aba, setAba] = useState<Aba>('proximas');
  const [busca, setBusca] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [puxando, setPuxando] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async (cursor?: string) => {
    setCarregando(true);
    setErro('');
    try {
      const nova = await carregarLinhaDoTempo({ tipos: ['CONSULTA'], cursor });
      setPagina((anterior) => (cursor && anterior ? juntarPaginas(anterior, nova) : nova));
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
    } finally {
      setCarregando(false);
      setPuxando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  const termo = normalizar(busca.trim());
  const corresponde = (item: ItemDaLinhaDoTempo) =>
    !termo || normalizar(`${item.titulo} ${item.detalhe ?? ''}`).includes(termo);

  const proximas = (pagina?.proximos ?? []).filter(corresponde);
  const meses = (pagina?.passados ?? [])
    .map((grupo) => ({ ...grupo, itens: grupo.itens.filter(corresponde) }))
    .filter((grupo) => grupo.itens.length > 0);
  const totalRealizadas = (pagina?.passados ?? []).reduce((soma, grupo) => soma + grupo.itens.length, 0);

  const abrir = (id: string) => router.push({ pathname: '/consulta/[id]', params: { id } });
  const registrar = () => router.push('/consulta/nova');

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[estilos.tela, { paddingTop: margens.top + 16 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={puxando}
            tintColor={cores.primaria}
            onRefresh={() => {
              setPuxando(true);
              void carregar();
            }}
          />
        }
      >
        <View style={estilos.topo}>
          <Text style={[tipo.titulo1, { color: cores.tinta, flex: 1 }]}>Consultas</Text>
          <Botao titulo="Nova" icone="add" compacto onPress={registrar} />
        </View>

        <View style={[estilos.busca, buscando && { borderColor: cores.primaria }]}>
          <Ionicons name="search" size={20} color={cores.suave} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar por especialidade ou local"
            placeholderTextColor={translucida(cores.suave, 0.8)}
            style={estilos.entradaDaBusca}
            returnKeyType="search"
            accessibilityLabel="Buscar consultas"
            onFocus={() => setBuscando(true)}
            onBlur={() => setBuscando(false)}
          />
          {busca ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setBusca('')} hitSlop={10}>
              <Ionicons name="close-circle" size={20} color={cores.suave} />
            </Pressable>
          ) : null}
        </View>

        <View style={estilos.segmentos} accessibilityRole="tablist">
          <Segmento
            rotulo="Marcadas"
            contagem={pagina ? proximas.length : undefined}
            ativo={aba === 'proximas'}
            onPress={() => setAba('proximas')}
          />
          <Segmento
            rotulo="Realizadas"
            contagem={pagina ? (termo ? meses.reduce((s, g) => s + g.itens.length, 0) : totalRealizadas) : undefined}
            mais={!!pagina?.cursor}
            ativo={aba === 'realizadas'}
            onPress={() => setAba('realizadas')}
          />
        </View>

        <FaixaDeErro mensagem={erro} aoTentarDeNovo={() => void carregar()} />

        {!pagina && carregando ? (
          <Carregando />
        ) : !pagina ? null : aba === 'proximas' ? (
          proximas.length > 0 ? (
            <View style={estilos.grupo}>
              {proximas.map((item, indice) => (
                <LinhaDaConsulta key={item.id} item={item} futura primeira={indice === 0} aoAbrir={abrir} />
              ))}
            </View>
          ) : termo ? (
            <SemResultado busca={busca} />
          ) : (
            <Vazio
              icone="calendar-outline"
              titulo="Nenhuma consulta marcada"
              texto="Registre a próxima consulta para vê-la na linha do tempo e receber o aviso no celular."
              acao={<Botao titulo="Registrar consulta" icone="add" compacto onPress={registrar} estilo={{ marginTop: 8 }} />}
            />
          )
        ) : meses.length > 0 ? (
          <View style={{ gap: 20 }}>
            {meses.map((grupo) => (
              <View key={grupo.mes} style={{ gap: 10 }}>
                <Text style={[tipo.titulo3, { color: cores.tinta }]}>{nomeDoMes(grupo.mes)}</Text>
                <View style={estilos.grupo}>
                  {grupo.itens.map((item, indice) => (
                    <LinhaDaConsulta key={item.id} item={item} primeira={indice === 0} aoAbrir={abrir} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : termo ? (
          <SemResultado busca={busca} />
        ) : (
          <Vazio
            icone="checkmark-done-outline"
            titulo="Nenhuma consulta realizada"
            texto="As consultas passam para cá depois da data marcada. Consultas antigas também podem ser registradas."
          />
        )}

        {aba === 'realizadas' && pagina?.cursor && (
          <Botao
            titulo="Carregar mais"
            variante="secundaria"
            ocupado={carregando}
            onPress={() => void carregar(pagina.cursor ?? undefined)}
          />
        )}
      </ScrollView>
    </View>
  );
}

function Segmento({
  rotulo,
  contagem,
  mais = false,
  ativo,
  onPress,
}: {
  rotulo: string;
  contagem?: number;
  /** Há mais para carregar: a contagem é parcial. */
  mais?: boolean;
  ativo: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: ativo }}
      onPress={onPress}
      style={[estilos.segmento, ativo && estilos.segmentoAtivo]}
    >
      <Text style={[tipo.rotulo, { color: ativo ? cores.tinta : cores.suave }]}>
        {rotulo}
        {contagem !== undefined ? ` (${contagem}${mais ? '+' : ''})` : ''}
      </Text>
    </Pressable>
  );
}

function LinhaDaConsulta({
  item,
  futura = false,
  primeira,
  aoAbrir,
}: {
  item: ItemDaLinhaDoTempo;
  futura?: boolean;
  primeira: boolean;
  aoAbrir: (id: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.titulo}, ${diaDoMes(item.data)} de ${mesCurto(item.data)} às ${formatarHora(item.data)}`}
      onPress={() => aoAbrir(item.id)}
      style={({ pressed }) => [
        estilos.linha,
        !primeira && estilos.divisoria,
        pressed && { backgroundColor: cores.superficieSuave },
      ]}
    >
      <View style={[estilos.data, futura && { backgroundColor: cores.primariaClara }]}>
        <Text style={[tipo.legenda, { color: futura ? cores.primaria : cores.suave }]}>
          {diaDaSemanaCurto(item.data)}
        </Text>
        <Text style={[tipo.titulo2, { color: cores.tinta, lineHeight: 24 }]}>{diaDoMes(item.data)}</Text>
        <Text style={[tipo.legenda, { color: futura ? cores.primaria : cores.suave }]}>
          {mesCurto(item.data)}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[tipo.titulo3, { color: cores.tinta }]}>{item.titulo}</Text>
        <Text style={[tipo.apoio, { color: cores.suave }]} numberOfLines={1}>
          {formatarHora(item.data)}
          {item.detalhe ? `, ${item.detalhe}` : ''}
        </Text>
        {futura && (
          <Text style={[tipo.legenda, { color: cores.primaria }]}>{quando(item.data)}</Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={20} color={cores.suave} />
    </Pressable>
  );
}

function SemResultado({ busca }: { busca: string }) {
  return (
    <Vazio
      icone="search-outline"
      titulo={`Nada encontrado para “${busca.trim()}”`}
      texto="Confira a grafia ou busque pela especialidade, como cardiologia, ou pelo local."
    />
  );
}

/** Busca sem diferença de maiúsculas e acentos: "clinica" acha "Clínica". */
function normalizar(texto: string): string {
  let semAcento = texto;
  try {
    semAcento = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  } catch {
    // Motor JS sem normalize: a busca só passa a diferenciar acentos.
  }
  return semAcento.toLowerCase();
}

const estilos = StyleSheet.create({
  tela: {
    paddingHorizontal: espaco.tela,
    paddingBottom: 32,
    gap: 16,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: raio.campo,
    borderWidth: 1.5,
    borderColor: cores.superficie,
    backgroundColor: cores.superficie,
  },
  entradaDaBusca: { ...tipo.corpo, ...semContornoNaWeb, flex: 1, color: cores.tinta, paddingVertical: 10 },
  segmentos: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: raio.campo,
    backgroundColor: translucida(cores.trilho, 0.45),
  },
  segmento: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: raio.campo - 3,
  },
  segmentoAtivo: { backgroundColor: cores.superficie },
  grupo: { backgroundColor: cores.superficie, borderRadius: raio.cartao, overflow: 'hidden' },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  divisoria: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.linha },
  data: {
    width: 54,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: cores.superficieSuave,
  },
});
