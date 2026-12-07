import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CampoDeInstante, instanteDosCampos, Secao, TelaDeFormulario } from '@/components/formulario';
import { Campo, Chip } from '@/components/ui';
import { mensagemDaFalha, registrarMedicao } from '@/lib/api';
import { instante } from '@/lib/datas';
import { recado } from '@/lib/recado';

/** Medições mais comuns; qualquer outro tipo e unidade também vale. */
const MEDICOES_COMUNS: { tipo: string; unidade: string }[] = [
  { tipo: 'Peso', unidade: 'kg' },
  { tipo: 'Pressão sistólica', unidade: 'mmHg' },
  { tipo: 'Pressão diastólica', unidade: 'mmHg' },
  { tipo: 'Glicemia', unidade: 'mg/dL' },
  { tipo: 'Frequência cardíaca', unidade: 'bpm' },
  { tipo: 'Temperatura', unidade: '°C' },
];

/** Registrar medição manual (Indicadores → RecordIndicatorUseCase). */
export default function NovaMedicaoScreen() {
  const router = useRouter();
  const [tipoDaMedicao, setTipoDaMedicao] = useState('');
  const [unidade, setUnidade] = useState('');
  const [valor, setValor] = useState('');
  const [quando, setQuando] = useState(() => instanteDosCampos(new Date().toISOString()));
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function aoSalvar() {
    const numero = Number(valor.replace(',', '.'));
    const medidaEm = instante(quando.data, quando.hora);
    if (!tipoDaMedicao.trim() || !unidade.trim()) return setErro('Informe o que foi medido e a unidade.');
    if (!valor.trim() || Number.isNaN(numero)) return setErro('Informe o valor medido.');
    if (!medidaEm) return setErro('Confira a data e a hora da medição.');

    setOcupado(true);
    setErro('');
    try {
      await registrarMedicao({ tipo: tipoDaMedicao.trim(), unidade: unidade.trim(), valor: numero, medidaEm });
      recado.mostrar('Medição registrada', `${tipoDaMedicao.trim()}: ${valor} ${unidade.trim()}`);
      router.back();
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setOcupado(false);
    }
  }

  return (
    <TelaDeFormulario erro={erro} rotuloDoBotao="Registrar medição" ocupado={ocupado} aoEnviar={aoSalvar}>
      <Secao titulo="O que foi medido">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MEDICOES_COMUNS.map((opcao) => (
            <Chip
              key={opcao.tipo}
              rotulo={opcao.tipo}
              escolhido={tipoDaMedicao === opcao.tipo}
              onPress={() => {
                setTipoDaMedicao(opcao.tipo);
                setUnidade(opcao.unidade);
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 3 }}>
            <Campo rotulo="Tipo" value={tipoDaMedicao} onChangeText={setTipoDaMedicao} placeholder="Ex.: Peso" />
          </View>
          <View style={{ flex: 2 }}>
            <Campo rotulo="Unidade" value={unidade} onChangeText={setUnidade} placeholder="kg" autoCapitalize="none" />
          </View>
        </View>
      </Secao>

      <Campo rotulo="Valor" keyboardType="decimal-pad" value={valor} onChangeText={setValor} placeholder="Ex.: 68,4" />

      <CampoDeInstante rotulo="Medido em" valor={quando} aoMudar={setQuando} />
    </TelaDeFormulario>
  );
}
