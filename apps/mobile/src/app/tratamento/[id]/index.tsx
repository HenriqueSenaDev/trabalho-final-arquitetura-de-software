import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CampoDeInstante, instanteDosCampos } from '@/components/formulario';
import { Botao, Etiqueta, FaixaDeErro, Folha } from '@/components/ui';
import { cores, espaco, tipo } from '@/constants/tema';
import { encerrarTratamento, mensagemDaFalha } from '@/lib/api';
import { formatarDataLonga, formatarHora, instante } from '@/lib/datas';
import { recado } from '@/lib/recado';

/**
 * Tratamento aberto pela linha do tempo. Daqui o titular revisa ou encerra
 * o tratamento (SaveTreatmentUseCase com closeAt), o que cancela os avisos
 * de dose seguintes.
 */
export default function TratamentoScreen() {
  const router = useRouter();
  const { id, titulo, detalhe, data } = useLocalSearchParams<{
    id: string;
    titulo?: string;
    detalhe?: string;
    data?: string;
  }>();
  const [encerrando, setEncerrando] = useState(false);
  const [quando, setQuando] = useState(() => instanteDosCampos(new Date().toISOString()));
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  async function encerrar() {
    const em = instante(quando.data, quando.hora);
    if (!em) return setErro('Confira a data e a hora do encerramento.');
    setOcupado(true);
    setErro('');
    try {
      await encerrarTratamento(id, em);
      setEncerrando(false);
      recado.mostrar('Tratamento encerrado', 'Os avisos de dose seguintes foram cancelados.');
      router.back();
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={estilos.tela}>
      <View style={{ gap: 8 }}>
        <Etiqueta tipo="INICIO_TRATAMENTO" texto="Tratamento" />
        <Text style={[tipo.titulo1, { color: cores.tinta }]}>{titulo || 'Tratamento'}</Text>
        {detalhe ? <Text style={[tipo.corpoForte, { color: cores.suave }]}>{detalhe}</Text> : null}
        {data ? (
          <Text style={[tipo.apoio, { color: cores.suave }]}>
            {formatarDataLonga(data)}, às {formatarHora(data)}
          </Text>
        ) : null}
      </View>

      <FaixaDeErro mensagem={encerrando ? '' : erro} />
      <Botao
        titulo="Revisar tratamento"
        icone="create-outline"
        variante="secundaria"
        onPress={() => router.push({ pathname: '/tratamento/[id]/revisar', params: { id, nome: titulo ?? '' } })}
      />
      <Botao titulo="Encerrar tratamento" icone="stop-circle-outline" variante="perigo" onPress={() => setEncerrando(true)} />

      <Folha
        aberta={encerrando}
        aoFechar={() => setEncerrando(false)}
        titulo="Encerrar tratamento?"
        texto="O tratamento continua no histórico, e os avisos de dose depois do encerramento são cancelados."
      >
        <CampoDeInstante rotulo="Encerrar em" valor={quando} aoMudar={setQuando} />
        <FaixaDeErro mensagem={erro} />
        <Botao titulo="Encerrar" variante="perigo" ocupado={ocupado} onPress={() => void encerrar()} />
        <Botao titulo="Voltar" variante="texto" onPress={() => setEncerrando(false)} />
      </Folha>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { padding: espaco.tela, paddingTop: 4, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
