import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemDaTrilha, MarcoDeHoje, TrechoDaTrilha } from '@/components/trilha';
import { Botao, Carregando, Chip, FaixaDeErro, Folha, Vazio } from '@/components/ui';
import { cores, espaco, filtrosDaLinha, raio, tipo, translucida } from '@/constants/tema';
import {
  carregarLinhaDoTempo,
  DetalheDaConsulta,
  detalharConsulta,
  ItemDaLinhaDoTempo,
  mensagemDaFalha,
  PaginaLinhaDoTempo,
  sair,
} from '@/lib/api';
import {
  diaEHora,
  formatarDataLonga,
  formatarHora,
  mesmoDia,
  nomeDoMes,
  quando,
} from '@/lib/datas';
import { destinoDoRegistro, juntarPaginas, montarLinha, RegistroDaLinha } from '@/lib/linha-do-tempo';
import { useSessao } from '@/lib/sessao';

type Filtro = (typeof filtrosDaLinha)[number];

/**
 * Início: a próxima consulta em destaque e a linha do tempo do titular
 * (consultas, retornos, exames, tratamentos e medições), relida da Core API
 * toda vez que a aba ganha foco.
 */
export default function InicioScreen() {
  const router = useRouter();
  const margens = useSafeAreaInsets();
  const titular = useSessao()?.titular;
  const [pagina, setPagina] = useState<PaginaLinhaDoTempo | null>(null);
  const [proxima, setProxima] = useState<DetalheDaConsulta | null>(null);
  const [agora, setAgora] = useState(() => new Date());
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [puxando, setPuxando] = useState(false);
  const [erro, setErro] = useState('');
  const [contaAberta, setContaAberta] = useState(false);

  const carregar = useCallback(async (cursor?: string) => {
    setCarregando(true);
    setErro('');
    try {
      const nova = await carregarLinhaDoTempo({ cursor });
      if (cursor) {
        setPagina((anterior) => (anterior ? juntarPaginas(anterior, nova) : nova));
        return;
      }
      setAgora(new Date());
      setPagina(nova);
      const primeira = nova.proximos.find((item) => item.tipo === 'CONSULTA');
      setProxima(primeira ? await detalharConsulta(primeira.id).catch(() => null) : null);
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

  const abrirConsulta = (id: string) =>
    router.push({ pathname: '/consulta/[id]', params: { id } });

  /** Cada acontecimento da linha do tempo abre a tela do seu registro. */
  function abrirRegistro(registro: RegistroDaLinha) {
    switch (destinoDoRegistro(registro.tipo)) {
      case 'consulta':
        return abrirConsulta(registro.id);
      case 'exame':
        return router.push({ pathname: '/exame/[id]', params: { id: registro.id } });
      case 'tratamento':
        return router.push({
          pathname: '/tratamento/[id]',
          params: { id: registro.id, titulo: registro.titulo, detalhe: registro.detalhe ?? '', data: registro.data },
        });
      case 'medicoes':
        return router.push('/medicoes');
    }
  }

  const linha = pagina ? montarLinha(pagina, filtro?.tipos ?? null, agora) : null;
  const vazia = linha && linha.proximos.length === 0 && linha.meses.length === 0;
  const proximoItem = pagina?.proximos[0] ?? null;

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[estilos.tela, { paddingTop: margens.top + 16 }]}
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
          <View style={{ flex: 1 }}>
            <Text style={[tipo.titulo1, { color: cores.tinta }]}>
              Olá, {primeiroNome(titular?.nome)}
            </Text>
            <Text style={[tipo.apoio, { color: cores.suave }]}>{formatarDataLonga(agora.toISOString())}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Conta e sair"
            onPress={() => setContaAberta(true)}
            style={({ pressed }) => [estilos.avatar, pressed && { opacity: 0.8 }]}
          >
            <Text style={[tipo.rotulo, { color: cores.primariaProfunda }]}>
              {iniciais(titular?.nome)}
            </Text>
          </Pressable>
        </View>

        {!pagina && carregando ? (
          <Carregando />
        ) : (
          <Destaque
            item={proximoItem}
            consulta={proxima}
            agora={agora}
            aoAbrir={abrirConsulta}
            aoRegistrar={() => router.push('/consulta/nova')}
          />
        )}

        <FaixaDeErro mensagem={erro} aoTentarDeNovo={() => void carregar()} />

        {linha && (
          <View style={{ gap: 12 }}>
            <Text style={[tipo.titulo2, { color: cores.tinta }]}>Linha do tempo</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={estilos.filtros}
              style={estilos.faixaDeFiltros}
            >
              <Chip rotulo="Tudo" escolhido={filtro === null} onPress={() => setFiltro(null)} />
              {filtrosDaLinha.map((opcao) => (
                <Chip
                  key={opcao.rotulo}
                  rotulo={opcao.rotulo}
                  cor={opcao.cor}
                  ponto
                  escolhido={filtro === opcao}
                  onPress={() => setFiltro(filtro === opcao ? null : opcao)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {vazia ? (
          <Vazio
            icone="git-commit-outline"
            titulo={filtro ? `Nada em ${filtro.rotulo.toLowerCase()}` : 'Linha do tempo vazia'}
            texto="Consultas, retornos, exames, tratamentos e medições entram aqui no dia em que acontecem."
            acao={
              <Botao
                titulo="Registrar consulta"
                icone="add"
                compacto
                onPress={() => router.push('/consulta/nova')}
                estilo={{ marginTop: 8 }}
              />
            }
          />
        ) : (
          linha && (
            <Linha
              linha={linha}
              agora={agora}
              temMais={!!pagina?.cursor}
              aoAbrir={abrirRegistro}
            />
          )
        )}

        {pagina?.cursor && (
          <Botao
            titulo="Carregar meses anteriores"
            variante="secundaria"
            ocupado={carregando}
            onPress={() => void carregar(pagina.cursor ?? undefined)}
          />
        )}
      </ScrollView>

      <Folha
        aberta={contaAberta}
        aoFechar={() => setContaAberta(false)}
        titulo={titular?.nome ?? 'Sua conta'}
        texto="Ao sair, este aparelho deixa de receber os avisos das suas consultas até você entrar de novo."
      >
        <Botao
          titulo="Sair deste aparelho"
          icone="log-out-outline"
          variante="perigo"
          onPress={() => {
            setContaAberta(false);
            void sair();
          }}
        />
        <Botao titulo="Continuar conectado" variante="texto" onPress={() => setContaAberta(false)} />
      </Folha>
    </View>
  );
}

/** Próxima consulta em destaque, com a contagem e a situação do aviso. */
function Destaque({
  item,
  consulta,
  agora,
  aoAbrir,
  aoRegistrar,
}: {
  item: ItemDaLinhaDoTempo | null;
  consulta: DetalheDaConsulta | null;
  agora: Date;
  aoAbrir: (id: string) => void;
  aoRegistrar: () => void;
}) {
  if (!item) {
    return (
      <View style={estilos.destaque}>
        <Text style={[tipo.titulo2, { color: cores.sobrePrimaria }]}>Nenhuma consulta marcada</Text>
        <Text style={[tipo.corpo, { color: cores.primariaClara }]}>
          Registre a próxima e receba o aviso no celular antes do horário.
        </Text>
        <Botao
          titulo="Registrar consulta"
          icone="add"
          onPress={aoRegistrar}
          estilo={estilos.botaoDoDestaque}
          variante="secundaria"
        />
      </View>
    );
  }

  const retorno = item.tipo === 'RETORNO';
  const aviso = !retorno && consulta?.id === item.id ? consulta.aviso : null;
  const lugar = retorno ? item.detalhe : (consulta?.local ?? item.detalhe);
  const profissional = !retorno && consulta?.id === item.id ? consulta.profissional : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Abre o detalhe da consulta"
      onPress={() => aoAbrir(item.id)}
      style={({ pressed }) => [estilos.destaque, pressed && { opacity: 0.92 }]}
    >
      <View style={estilos.linhaDoDestaque}>
        <Text style={[tipo.legenda, { color: cores.primariaClara }]}>
          {retorno ? 'Próximo retorno' : 'Próxima consulta'}
        </Text>
        <View style={estilos.contagem}>
          <Text style={[tipo.rotulo, { color: cores.primariaProfunda }]}>
            {quando(item.data, agora)}
          </Text>
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={[tipo.destaque, { color: cores.sobrePrimaria }]}>{item.titulo}</Text>
        <Text style={[tipo.corpoForte, { color: cores.sobrePrimaria }]}>
          {formatarDataLonga(item.data, agora)}, às {formatarHora(item.data)}
        </Text>
        {[profissional, lugar].filter(Boolean).map((texto) => (
          <Text key={texto} style={[tipo.apoio, { color: cores.primariaClara }]}>
            {texto}
          </Text>
        ))}
      </View>

      {!retorno && (
        <View style={estilos.avisoDoDestaque}>
          <Ionicons
            name={aviso?.estado === 'PENDENTE' ? 'notifications' : 'notifications-off-outline'}
            size={18}
            color={aviso?.estado === 'PENDENTE' ? cores.aviso : cores.primariaClara}
          />
          <Text style={[tipo.apoio, { color: cores.primariaClara, flex: 1 }]}>
            {aviso?.estado === 'PENDENTE'
              ? `Aviso ${diaEHora(aviso.instante)}`
              : 'Sem aviso no celular'}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={cores.primariaClara} />
        </View>
      )}
    </Pressable>
  );
}

/** Eixo contínuo: próximos (do mais distante ao mais perto), hoje, e os meses passados. */
function Linha({
  linha,
  agora,
  temMais,
  aoAbrir,
}: {
  linha: ReturnType<typeof montarLinha>;
  agora: Date;
  temMais: boolean;
  aoAbrir: (registro: RegistroDaLinha) => void;
}) {
  const semPassado = linha.meses.length === 0;
  const itens = (lista: RegistroDaLinha[], ultimoDaLinha: boolean) =>
    lista.map((registro, indice) => (
      <ItemDaTrilha
        key={registro.chave}
        registro={registro}
        mostrarData={indice === 0 || !mesmoDia(lista[indice - 1].data, registro.data)}
        fim={ultimoDaLinha && indice === lista.length - 1 && !temMais}
        aoAbrir={aoAbrir}
      />
    ));

  return (
    <View>
      {linha.proximos.length > 0 && (
        <>
          <TrechoDaTrilha titulo="Próximos" inicio />
          {itens(linha.proximos, false)}
        </>
      )}
      <MarcoDeHoje
        texto={formatarDataLonga(agora.toISOString(), agora)}
        inicio={linha.proximos.length === 0}
        fim={semPassado}
      />
      {linha.meses.map((grupo, indice) => (
        <Fragment key={grupo.mes}>
          <TrechoDaTrilha titulo={nomeDoMes(grupo.mes)} />
          {itens(grupo.itens, indice === linha.meses.length - 1)}
        </Fragment>
      ))}
    </View>
  );
}

function primeiroNome(nome?: string): string {
  return nome?.split(' ')[0] ?? '';
}

function iniciais(nome?: string): string {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean);
  const ultima = partes.length > 1 ? partes[partes.length - 1] : '';
  return ((partes[0]?.[0] ?? '') + (ultima[0] ?? '')).toUpperCase();
}

const estilos = StyleSheet.create({
  tela: {
    paddingHorizontal: espaco.tela,
    paddingBottom: 32,
    gap: 20,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.primariaClara,
  },
  destaque: {
    backgroundColor: cores.primariaProfunda,
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  linhaDoDestaque: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  contagem: {
    backgroundColor: cores.aviso,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: raio.pilula,
  },
  avisoDoDestaque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: translucida(cores.primariaClara, 0.2),
  },
  botaoDoDestaque: { alignSelf: 'flex-start', marginTop: 4 },
  faixaDeFiltros: { marginHorizontal: -espaco.tela },
  filtros: { gap: 8, paddingHorizontal: espaco.tela },
});
