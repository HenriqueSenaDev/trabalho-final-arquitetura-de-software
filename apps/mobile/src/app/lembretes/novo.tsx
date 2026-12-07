import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { CampoDeInstante, instanteVazio, Secao, TelaDeFormulario } from '@/components/formulario';
import { Campo, Chip } from '@/components/ui';
import { cores, tipo } from '@/constants/tema';
import { criarLembrete, mensagemDaFalha } from '@/lib/api';
import { diaEHora, instante } from '@/lib/datas';
import { recado } from '@/lib/recado';

/** Frequência do lembrete: aviso único ou periódico (de 15 minutos a 7 dias). */
const FREQUENCIAS: { rotulo: string; minutos: number | null }[] = [
  { rotulo: 'Uma vez', minutos: null },
  { rotulo: 'A cada 4 h', minutos: 4 * 60 },
  { rotulo: 'A cada 8 h', minutos: 8 * 60 },
  { rotulo: 'A cada 12 h', minutos: 12 * 60 },
  { rotulo: 'Todo dia', minutos: 24 * 60 },
  { rotulo: 'Toda semana', minutos: 7 * 24 * 60 },
];

/** Lembrete avulso (Lembretes → ScheduleReminderUseCase, tipo genérico). */
export default function NovoLembreteScreen() {
  const router = useRouter();
  const [titulo, setTitulo] = useState('');
  const [inicio, setInicio] = useState(instanteVazio);
  const [frequencia, setFrequencia] = useState(FREQUENCIAS[0]);
  const [temTermino, setTemTermino] = useState(false);
  const [termino, setTermino] = useState(instanteVazio);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const periodico = frequencia.minutos !== null;

  async function aoSalvar() {
    const inicioIso = instante(inicio.data, inicio.hora);
    const terminoIso = periodico && temTermino ? instante(termino.data, termino.hora) : null;
    if (!titulo.trim()) return setErro('Dê um título ao lembrete.');
    if (!inicioIso) return setErro('Confira a data e a hora do aviso.');
    if (periodico && temTermino && !terminoIso) return setErro('Confira a data e a hora do término.');

    setOcupado(true);
    setErro('');
    try {
      await criarLembrete({
        titulo: titulo.trim(),
        inicio: inicioIso,
        intervaloMinutos: frequencia.minutos ?? undefined,
        termino: terminoIso ?? undefined,
      });
      recado.mostrar('Lembrete criado', `Primeiro aviso ${diaEHora(inicioIso)}.`);
      router.back();
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setOcupado(false);
    }
  }

  return (
    <TelaDeFormulario erro={erro} rotuloDoBotao="Criar lembrete" ocupado={ocupado} aoEnviar={aoSalvar}>
      <Secao>
        <Campo rotulo="Título" value={titulo} onChangeText={setTitulo} placeholder="Ex.: Medir a pressão" />
        <Text style={[tipo.apoio, { color: cores.suave }]}>
          O título fica só no app. O aviso no celular é genérico, sem o conteúdo do lembrete.
        </Text>
      </Secao>

      <CampoDeInstante rotulo="Primeiro aviso" valor={inicio} aoMudar={setInicio} />

      <Secao titulo="Frequência">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {FREQUENCIAS.map((opcao) => (
            <Chip key={opcao.rotulo} rotulo={opcao.rotulo} escolhido={frequencia === opcao} onPress={() => setFrequencia(opcao)} />
          ))}
        </View>
      </Secao>

      {periodico && (
        <Secao>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={[tipo.corpoForte, { color: cores.tinta, flex: 1 }]}>Tem data para terminar</Text>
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
      )}
    </TelaDeFormulario>
  );
}
