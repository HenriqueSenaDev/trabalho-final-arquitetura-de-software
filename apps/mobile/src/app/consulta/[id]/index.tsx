import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Botao, Carregando, Etiqueta, FaixaDeErro, Folha, NomeDoIcone, Vazio } from '@/components/ui';
import { cores, espaco, raio, tipo, translucida } from '@/constants/tema';
import {
  alterarConsulta,
  AvisoDaConsulta,
  DetalheDaConsulta,
  detalharConsulta,
  excluirConsulta,
  mensagemDaFalha,
} from '@/lib/api';
import { diaEHora, formatarDataHora, formatarDataLonga, formatarHora, jaPassou, quando } from '@/lib/datas';
import { ApiError } from '@/lib/http-client';
import { recado } from '@/lib/recado';

/**
 * Detalhe de uma consulta (RF2), aberto pela linha do tempo ou pela lista.
 * Daqui o titular edita (remarca, corrige, muda o aviso), cancela o aviso e
 * exclui a consulta (RF1.1).
 */
export default function ConsultaScreen() {
  const router = useRouter();
  const margens = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detalhe, setDetalhe] = useState<DetalheDaConsulta | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState<'aviso' | 'excluir' | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  const tratarFalha = useCallback((falha: unknown) => {
    if (falha instanceof ApiError && falha.status === 404) setIndisponivel(true);
    else setErro(mensagemDaFalha(falha));
  }, []);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setDetalhe(await detalharConsulta(id));
    } catch (falha) {
      tratarFalha(falha);
    }
  }, [id, tratarFalha]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  async function cancelarAviso() {
    setOcupado('aviso');
    setErro('');
    try {
      await alterarConsulta(id, { lembrete: null });
      recado.mostrar('Aviso cancelado', 'A consulta continua no histórico.');
      await carregar();
    } catch (falha) {
      tratarFalha(falha);
    } finally {
      setOcupado(null);
    }
  }

  async function excluir() {
    setOcupado('excluir');
    try {
      await excluirConsulta(id);
      setConfirmandoExclusao(false);
      recado.mostrar('Consulta excluída');
      router.back();
    } catch (falha) {
      setConfirmandoExclusao(false);
      tratarFalha(falha);
      setOcupado(null);
    }
  }

  const editar = () => router.push({ pathname: '/consulta/[id]/editar', params: { id } });

  if (indisponivel) {
    return (
      <Vazio
        icone="document-outline"
        titulo="Consulta indisponível"
        texto="Ela pode ter sido excluída em outro aparelho."
        acao={<Botao titulo="Voltar" variante="secundaria" compacto onPress={() => router.back()} />}
      />
    );
  }
  if (!detalhe) {
    return (
      <View style={estilos.tela}>
        {erro ? <FaixaDeErro mensagem={erro} aoTentarDeNovo={() => void carregar()} /> : <Carregando />}
      </View>
    );
  }

  const futura = !jaPassou(detalhe.dataHora);
  const todas: { icone: NomeDoIcone; rotulo: string; valor: string }[] = [
    { icone: 'person-outline', rotulo: 'Profissional', valor: detalhe.profissional ?? '' },
    { icone: 'location-outline', rotulo: 'Local', valor: detalhe.local ?? '' },
    { icone: 'chatbubble-ellipses-outline', rotulo: 'Motivo', valor: detalhe.motivo ?? '' },
    {
      icone: 'return-down-forward-outline',
      rotulo: 'Retorno',
      valor: detalhe.retornoEm
        ? `${formatarDataLonga(detalhe.retornoEm)}, às ${formatarHora(detalhe.retornoEm)}`
        : '',
    },
  ];
  const informacoes = todas.filter((informacao) => informacao.valor !== '');

  return (
    <>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[estilos.tela, { paddingBottom: margens.bottom + 32 }]}>
        <View style={{ gap: 8 }}>
          <View style={estilos.etiquetas}>
            <Etiqueta tipo="CONSULTA" />
            <Text style={[tipo.legenda, { color: cores.suave }]}>{quando(detalhe.dataHora)}</Text>
          </View>
          <Text style={[tipo.titulo1, { color: cores.tinta }]}>{detalhe.especialidade}</Text>
          <Text style={[tipo.corpoForte, { color: cores.suave }]}>
            {formatarDataLonga(detalhe.dataHora)}, às {formatarHora(detalhe.dataHora)}
          </Text>
        </View>

        <View style={estilos.cartao}>
          {informacoes.length === 0 ? (
            <Text style={[tipo.apoio, { color: cores.suave, padding: 16 }]}>
              Só a data está registrada. Edite para incluir profissional, local ou retorno.
            </Text>
          ) : (
            informacoes.map((informacao, indice) => (
              <View
                key={informacao.rotulo}
                style={[estilos.informacao, indice > 0 && estilos.divisoria]}
              >
                <Ionicons name={informacao.icone} size={20} color={cores.primaria} />
                <View style={{ flex: 1 }}>
                  <Text style={[tipo.legenda, { color: cores.suave }]}>{informacao.rotulo}</Text>
                  <Text style={[tipo.corpo, { color: cores.tinta }]}>{informacao.valor}</Text>
                </View>
              </View>
            ))
          )}
        </View>

        {detalhe.anotacoes ? (
          <View style={[estilos.cartao, { padding: 16, gap: 6 }]}>
            <Text style={[tipo.rotulo, { color: cores.tinta }]}>Anotações</Text>
            <Text style={[tipo.corpo, { color: cores.tinta }]}>{detalhe.anotacoes}</Text>
          </View>
        ) : null}

        <CartaoDoAviso
          aviso={detalhe.aviso}
          futura={futura}
          ocupado={ocupado === 'aviso'}
          aoCancelar={() => void cancelarAviso()}
          aoAtivar={editar}
        />

        <FaixaDeErro mensagem={erro} />

        <View style={{ gap: 10 }}>
          <Botao titulo="Editar consulta" icone="create-outline" onPress={editar} />
          <Botao
            titulo="Excluir consulta"
            icone="trash-outline"
            variante="perigo"
            onPress={() => setConfirmandoExclusao(true)}
          />
        </View>

        <Text style={[tipo.legenda, { color: cores.suave, textAlign: 'center' }]}>
          Registrada em {formatarDataHora(detalhe.registradaEm)}
        </Text>
      </ScrollView>

      <Folha
        aberta={confirmandoExclusao}
        aoFechar={() => setConfirmandoExclusao(false)}
        titulo="Excluir esta consulta?"
        texto={
          detalhe.retornoEm || detalhe.aviso?.estado === 'PENDENTE'
            ? 'O retorno e o aviso pendente saem junto. Não dá para desfazer.'
            : 'Ela sai da linha do tempo. Não dá para desfazer.'
        }
      >
        <Botao
          titulo="Excluir consulta"
          icone="trash-outline"
          variante="perigo"
          ocupado={ocupado === 'excluir'}
          onPress={() => void excluir()}
        />
        <Botao titulo="Manter consulta" variante="texto" onPress={() => setConfirmandoExclusao(false)} />
      </Folha>
    </>
  );
}

/**
 * Situação do aviso no celular. A versão mostra o reagendamento do ADR 03:
 * cada mudança no aviso gera uma versão nova, e só ela é entregue.
 */
function CartaoDoAviso({
  aviso,
  futura,
  ocupado,
  aoCancelar,
  aoAtivar,
}: {
  aviso: AvisoDaConsulta | null;
  futura: boolean;
  ocupado: boolean;
  aoCancelar: () => void;
  aoAtivar: () => void;
}) {
  const pendente = aviso?.estado === 'PENDENTE';
  const { titulo, texto, icone } = descreverAviso(aviso, futura);
  return (
    <View style={[estilos.cartao, estilos.aviso]}>
      <View style={[estilos.iconeDoAviso, pendente && { backgroundColor: translucida(cores.aviso, 0.25) }]}>
        <Ionicons name={icone} size={22} color={pendente ? cores.avisoEscuro : cores.suave} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[tipo.corpoForte, { color: cores.tinta }]}>{titulo}</Text>
        <Text style={[tipo.apoio, { color: cores.suave }]}>{texto}</Text>
        {pendente ? (
          <Botao
            titulo="Cancelar aviso"
            variante="texto"
            compacto
            ocupado={ocupado}
            onPress={aoCancelar}
            estilo={estilos.acaoDoAviso}
          />
        ) : futura ? (
          <Botao
            titulo="Ativar aviso"
            variante="texto"
            compacto
            onPress={aoAtivar}
            estilo={estilos.acaoDoAviso}
          />
        ) : null}
      </View>
    </View>
  );
}

function descreverAviso(
  aviso: AvisoDaConsulta | null,
  futura: boolean,
): { titulo: string; texto: string; icone: NomeDoIcone } {
  const versao = aviso ? `Versão ${aviso.versao} do agendamento.` : '';
  switch (aviso?.estado) {
    case 'PENDENTE':
      return {
        titulo: `Aviso ${diaEHora(aviso.instante)}`,
        texto: `Chega neste aparelho no horário. ${versao}`,
        icone: 'notifications',
      };
    case 'ENVIADO':
      return { titulo: 'Aviso enviado', texto: versao, icone: 'checkmark-done' };
    case 'CANCELADO':
      return {
        titulo: 'Aviso cancelado',
        texto: futura ? `Ative de novo se quiser ser lembrado. ${versao}` : versao,
        icone: 'notifications-off-outline',
      };
    case 'FALHOU':
      return {
        titulo: 'Aviso não entregue',
        texto: `O provedor de notificações recusou o envio. ${versao}`,
        icone: 'alert-circle-outline',
      };
    default:
      return {
        titulo: 'Sem aviso',
        texto: futura ? 'Escolha quando quer ser lembrado.' : 'Consultas passadas não têm aviso.',
        icone: 'notifications-off-outline',
      };
  }
}

const estilos = StyleSheet.create({
  tela: {
    padding: espaco.tela,
    paddingTop: 4,
    gap: 20,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  etiquetas: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartao: { backgroundColor: cores.superficie, borderRadius: raio.cartao, overflow: 'hidden' },
  informacao: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  divisoria: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.linha },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 16 },
  iconeDoAviso: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.superficieSuave,
  },
  acaoDoAviso: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 32, marginTop: 4 },
});
