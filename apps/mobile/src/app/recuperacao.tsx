import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Cartao } from '@/components/formulario';
import { Botao, Campo, FaixaDeErro, Folha } from '@/components/ui';
import { cores, espaco, tipo } from '@/constants/tema';
import { mensagemDaFalha, recuperarDados, ResultadoDaRecuperacao } from '@/lib/api';
import { formatarDataHora } from '@/lib/datas';
import { recado } from '@/lib/recado';

/**
 * Recuperação de dados: o titular pede à Core API a restauração de um
 * ponto de recuperação (bundle) dele; a API repassa ao serviço de backup e
 * restauração, que troca o histórico atual pelo do bundle.
 */
export default function RecuperacaoScreen() {
  const [ponto, setPonto] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState<ResultadoDaRecuperacao | null>(null);

  async function recuperar() {
    setOcupado(true);
    setErro('');
    try {
      const feito = await recuperarDados(ponto.trim());
      setResultado(feito);
      setConfirmando(false);
      recado.mostrar('Dados recuperados');
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setConfirmando(false);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={estilos.tela} keyboardShouldPersistTaps="handled">
      <Text style={[tipo.corpo, { color: cores.suave }]}>
        O PersonalHealth guarda cópias de segurança cifradas do seu histórico (consultas, exames e anexos,
        tratamentos e medições). Recuperar um ponto troca o histórico atual pelo daquela cópia.
      </Text>

      <Campo
        rotulo="Ponto de recuperação"
        value={ponto}
        onChangeText={(texto) => {
          setPonto(texto);
          setErro('');
        }}
        placeholder="Ex.: 20261206T221500123Z"
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <FaixaDeErro mensagem={erro} />
      <Botao
        titulo="Recuperar dados"
        icone="cloud-download-outline"
        desabilitado={!ponto.trim()}
        onPress={() => setConfirmando(true)}
      />

      {resultado ? (
        <Cartao>
          <View style={{ padding: 16, gap: 4 }}>
            <Text style={[tipo.corpoForte, { color: cores.tinta }]}>Ponto {resultado.pontoDeRecuperacao} recuperado</Text>
            <Text style={[tipo.apoio, { color: cores.suave }]}>
              {resultado.registros} registro(s) e {resultado.anexos} anexo(s), em {formatarDataHora(resultado.restauradoEm)}.
            </Text>
          </View>
        </Cartao>
      ) : null}

      <Folha
        aberta={confirmando}
        aoFechar={() => setConfirmando(false)}
        titulo="Recuperar este ponto?"
        texto="O que foi registrado depois dessa cópia deixa de aparecer no seu histórico."
      >
        <Botao titulo="Recuperar" variante="perigo" ocupado={ocupado} onPress={() => void recuperar()} />
        <Botao titulo="Voltar" variante="texto" onPress={() => setConfirmando(false)} />
      </Folha>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { padding: espaco.tela, paddingTop: 4, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
