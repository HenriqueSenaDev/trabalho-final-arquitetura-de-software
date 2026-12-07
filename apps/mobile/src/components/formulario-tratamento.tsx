import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { CampoDeInstante, instanteDosCampos, instanteVazio, Secao, TelaDeFormulario } from '@/components/formulario';
import { Campo, Chip } from '@/components/ui';
import { cores, tipo } from '@/constants/tema';
import { DadosDoTratamento, mensagemDaFalha } from '@/lib/api';
import { instante } from '@/lib/datas';

/** Intervalos entre doses mais comuns; a API aceita de 15 minutos a 7 dias. */
const INTERVALOS: { rotulo: string; minutos: number }[] = [
  { rotulo: '4 em 4 h', minutos: 4 * 60 },
  { rotulo: '6 em 6 h', minutos: 6 * 60 },
  { rotulo: '8 em 8 h', minutos: 8 * 60 },
  { rotulo: '12 em 12 h', minutos: 12 * 60 },
  { rotulo: '1 vez ao dia', minutos: 24 * 60 },
  { rotulo: '1 vez por semana', minutos: 7 * 24 * 60 },
];

/**
 * Formulário de tratamento (SaveTreatmentUseCase): nome, dose, intervalo
 * entre doses, início e término opcional. Cada dose gera um aviso genérico
 * no celular, agendado pelo worker.
 */
export function FormularioTratamento({
  inicial,
  rotuloDoBotao,
  aoEnviar,
}: {
  inicial?: Partial<DadosDoTratamento>;
  rotuloDoBotao: string;
  aoEnviar: (dados: DadosDoTratamento) => Promise<void>;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [dose, setDose] = useState(inicial?.dose ?? '');
  const [intervalo, setIntervalo] = useState<number | null>(inicial?.intervaloMinutos ?? 8 * 60);
  const [horas, setHoras] = useState('');
  const [inicio, setInicio] = useState(inicial?.inicio ? instanteDosCampos(inicial.inicio) : instanteVazio);
  const [temTermino, setTemTermino] = useState(!!inicial?.termino);
  const [termino, setTermino] = useState(instanteDosCampos(inicial?.termino));
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const intervaloEscolhido = horas ? Math.round(Number(horas.replace(',', '.')) * 60) : intervalo;

  async function aoSalvar() {
    const inicioIso = instante(inicio.data, inicio.hora);
    const terminoIso = temTermino ? instante(termino.data, termino.hora) : null;
    if (!nome.trim()) return setErro('Informe o nome do tratamento.');
    if (!intervaloEscolhido || Number.isNaN(intervaloEscolhido)) return setErro('Escolha o intervalo entre doses.');
    if (!inicioIso) return setErro('Confira a data e a hora da primeira dose.');
    if (temTermino && !terminoIso) return setErro('Confira a data e a hora do término.');

    setOcupado(true);
    setErro('');
    try {
      await aoEnviar({
        nome: nome.trim(),
        dose: dose.trim() || undefined,
        intervaloMinutos: intervaloEscolhido,
        inicio: inicioIso,
        termino: terminoIso ?? undefined,
      });
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setOcupado(false);
    }
  }

  return (
    <TelaDeFormulario erro={erro} rotuloDoBotao={rotuloDoBotao} ocupado={ocupado} aoEnviar={aoSalvar}>
      <Secao>
        <Campo rotulo="Medicamento ou tratamento" value={nome} onChangeText={setNome} placeholder="Ex.: Amoxicilina" />
        <Campo rotulo="Dose (opcional)" value={dose} onChangeText={setDose} placeholder="Ex.: 500 mg, 1 comprimido" />
      </Secao>

      <Secao titulo="Intervalo entre doses">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {INTERVALOS.map((opcao) => (
            <Chip
              key={opcao.minutos}
              rotulo={opcao.rotulo}
              escolhido={!horas && intervalo === opcao.minutos}
              onPress={() => {
                setIntervalo(opcao.minutos);
                setHoras('');
              }}
            />
          ))}
        </View>
        <Campo
          rotulo="Outro intervalo, em horas (opcional)"
          keyboardType="decimal-pad"
          value={horas}
          onChangeText={setHoras}
          placeholder="Ex.: 36"
        />
      </Secao>

      <CampoDeInstante rotulo="Primeira dose" valor={inicio} aoMudar={setInicio} />

      <Secao>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[tipo.corpoForte, { color: cores.tinta }]}>Tem data para terminar</Text>
            <Text style={[tipo.apoio, { color: cores.suave }]}>Sem término, os avisos seguem até você encerrar.</Text>
          </View>
          <Switch
            value={temTermino}
            onValueChange={setTemTermino}
            trackColor={{ true: cores.primaria, false: cores.trilho }}
            thumbColor={cores.superficie}
            accessibilityLabel="Tem data para terminar"
          />
        </View>
        {temTermino && <CampoDeInstante rotulo="Término" valor={termino} aoMudar={setTermino} />}
      </Secao>
    </TelaDeFormulario>
  );
}
