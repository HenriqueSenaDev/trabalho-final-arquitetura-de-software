import { ReactNode, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { avisoEfetivo, SeletorDeAviso } from '@/components/seletor-de-aviso';
import { Botao, Campo, Chip, FaixaDeErro } from '@/components/ui';
import { cores, espaco, tipo } from '@/constants/tema';
import { DetalheDaConsulta, mensagemDaFalha } from '@/lib/api';
import { formatarDataLonga, instante, mascararData, mascararHora, paraCampos } from '@/lib/datas';

const ESPECIALIDADES_COMUNS = [
  'Clínico geral',
  'Cardiologia',
  'Dermatologia',
  'Ginecologia',
  'Oftalmologia',
  'Ortopedia',
  'Odontologia',
  'Psiquiatria',
];

export interface ValoresDaConsulta {
  especialidade: string;
  dataHora: string;
  profissional: string | null;
  local: string | null;
  motivo: string | null;
  anotacoes: string | null;
  retornoEm: string | null;
  /** Antecedência do aviso em minutos; null é sem aviso. */
  aviso: number | null;
  /** O titular mexeu no aviso. Na edição, sem mexer, a API mantém o aviso. */
  avisoAlterado: boolean;
}

type Erros = Partial<Record<'especialidade' | 'quando' | 'retorno', string>>;

/**
 * Formulário único para registrar e editar uma consulta. Valida o formato
 * no aparelho (datas que existem, retorno depois da consulta) para o
 * titular não esperar o servidor; as regras continuam na API, e o que ela
 * responder aparece no fim do formulário.
 */
export function FormularioConsulta({
  inicial,
  rotuloDoBotao,
  aoEnviar,
}: {
  inicial?: DetalheDaConsulta;
  rotuloDoBotao: string;
  aoEnviar: (valores: ValoresDaConsulta) => Promise<void>;
}) {
  const margens = useSafeAreaInsets();
  const camposIniciais = inicial ? paraCampos(inicial.dataHora) : { data: '', hora: '' };
  const retornoInicial = inicial?.retornoEm ? paraCampos(inicial.retornoEm) : { data: '', hora: '' };
  const antecedenciaAtual = inicial ? antecedenciaDoAviso(inicial) : null;

  const [especialidade, setEspecialidade] = useState(inicial?.especialidade ?? '');
  const [data, setData] = useState(camposIniciais.data);
  const [hora, setHora] = useState(camposIniciais.hora);
  const [profissional, setProfissional] = useState(inicial?.profissional ?? '');
  const [local, setLocal] = useState(inicial?.local ?? '');
  const [temRetorno, setTemRetorno] = useState(!!inicial?.retornoEm);
  const [retornoData, setRetornoData] = useState(retornoInicial.data);
  const [retornoHora, setRetornoHora] = useState(retornoInicial.hora);
  const [motivo, setMotivo] = useState(inicial?.motivo ?? '');
  const [anotacoes, setAnotacoes] = useState(inicial?.anotacoes ?? '');
  const [aviso, setAviso] = useState<number | null>(inicial ? antecedenciaAtual : 24 * 60);
  const [avisoAlterado, setAvisoAlterado] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  /** Mexer num campo marcado tira a marca dele; sem marcas, some o aviso geral. */
  function corrigido(campo: keyof Erros) {
    if (!erros[campo]) return;
    const restantes = { ...erros, [campo]: undefined };
    setErros(restantes);
    if (!Object.values(restantes).some(Boolean)) setErro('');
  }

  const dataHora = instante(data, hora);
  const previa = dataHora
    ? `${formatarDataLonga(dataHora)}, às ${hora}`
    : data.length === 10 && hora.length === 5
      ? null
      : 'Ex.: 10/03/2027 às 14:30';

  async function aoSalvar() {
    // Sem hora própria, o retorno usa a hora da consulta.
    const retornoEm = temRetorno ? instante(retornoData, retornoHora || hora) : null;
    const novos: Erros = {};
    if (!especialidade.trim()) novos.especialidade = 'Informe a especialidade.';
    if (!dataHora) novos.quando = 'Confira a data (DD/MM/AAAA) e a hora (HH:MM).';
    if (temRetorno && !retornoEm) novos.retorno = 'Confira a data do retorno (DD/MM/AAAA).';
    else if (retornoEm && dataHora && retornoEm <= dataHora)
      novos.retorno = 'O retorno precisa ser depois da consulta.';
    setErros(novos);
    if (!dataHora || Object.keys(novos).length > 0) {
      setErro('Corrija os campos marcados para continuar.');
      return;
    }

    setOcupado(true);
    setErro('');
    try {
      await aoEnviar({
        especialidade: especialidade.trim(),
        dataHora,
        profissional: profissional.trim() || null,
        local: local.trim() || null,
        motivo: motivo.trim() || null,
        anotacoes: anotacoes.trim() || null,
        retornoEm,
        aviso: avisoEfetivo(dataHora, aviso),
        // Uma escolha que deixou de valer (a data mudou) também conta como mudança.
        avisoAlterado: avisoAlterado || avisoEfetivo(dataHora, aviso) !== aviso,
      });
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setOcupado(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[estilos.tela, { paddingBottom: margens.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Secao>
          <Campo
            rotulo="Especialidade"
            value={especialidade}
            onChangeText={(texto) => {
              setEspecialidade(texto);
              corrigido('especialidade');
            }}
            placeholder="Ex.: Cardiologia"
            erro={erros.especialidade}
            autoCapitalize="sentences"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ marginHorizontal: -espaco.tela }}
            contentContainerStyle={estilos.sugestoes}
          >
            {ESPECIALIDADES_COMUNS.map((nome) => (
              <Chip
                key={nome}
                rotulo={nome}
                escolhido={especialidade.trim() === nome}
                onPress={() => {
                  setEspecialidade(nome);
                  corrigido('especialidade');
                }}
              />
            ))}
          </ScrollView>
        </Secao>

        <Secao>
          <View style={estilos.duasColunas}>
            <View style={{ flex: 3 }}>
              <Campo
                rotulo="Data"
                icone="calendar-outline"
                placeholder="DD/MM/AAAA"
                keyboardType="number-pad"
                maxLength={10}
                value={data}
                onChangeText={(texto) => {
                  setData(mascararData(texto));
                  corrigido('quando');
                }}
              />
            </View>
            <View style={{ flex: 2 }}>
              <Campo
                rotulo="Hora"
                icone="time-outline"
                placeholder="HH:MM"
                keyboardType="number-pad"
                maxLength={5}
                value={hora}
                onChangeText={(texto) => {
                  setHora(mascararHora(texto));
                  corrigido('quando');
                }}
              />
            </View>
          </View>
          <Text
            style={[
              tipo.apoio,
              { color: erros.quando || previa === null ? cores.perigo : dataHora ? cores.primaria : cores.suave },
            ]}
          >
            {erros.quando ?? previa ?? 'Essa data ou hora não existe.'}
          </Text>
        </Secao>

        <Secao>
          <Campo
            rotulo="Profissional (opcional)"
            icone="person-outline"
            value={profissional}
            onChangeText={setProfissional}
            placeholder="Ex.: Dra. Marta Ribeiro"
            autoCapitalize="words"
          />
          <Campo
            rotulo="Local (opcional)"
            icone="location-outline"
            value={local}
            onChangeText={setLocal}
            placeholder="Ex.: Hospital do Coração, sala 12"
          />
        </Secao>

        <Secao>
          <View style={estilos.interruptor}>
            <View style={{ flex: 1 }}>
              <Text style={[tipo.corpoForte, { color: cores.tinta }]}>Retorno já marcado</Text>
              <Text style={[tipo.apoio, { color: cores.suave }]}>
                Aparece na linha do tempo junto com a consulta.
              </Text>
            </View>
            <Switch
              value={temRetorno}
              onValueChange={(ligado) => {
                setTemRetorno(ligado);
                corrigido('retorno');
              }}
              trackColor={{ true: cores.primaria, false: cores.trilho }}
              thumbColor={cores.superficie}
              accessibilityLabel="Retorno já marcado"
            />
          </View>
          {temRetorno && (
            <>
              <View style={estilos.duasColunas}>
                <View style={{ flex: 3 }}>
                  <Campo
                    rotulo="Data do retorno"
                    placeholder="DD/MM/AAAA"
                    keyboardType="number-pad"
                    maxLength={10}
                    value={retornoData}
                    onChangeText={(texto) => {
                      setRetornoData(mascararData(texto));
                      corrigido('retorno');
                    }}
                  />
                </View>
                <View style={{ flex: 2 }}>
                  <Campo
                    rotulo="Hora"
                    placeholder={hora || 'HH:MM'}
                    keyboardType="number-pad"
                    maxLength={5}
                    value={retornoHora}
                    onChangeText={(texto) => {
                      setRetornoHora(mascararHora(texto));
                      corrigido('retorno');
                    }}
                  />
                </View>
              </View>
              <Text style={[tipo.apoio, { color: erros.retorno ? cores.perigo : cores.suave }]}>
                {erros.retorno ?? 'Sem hora, o retorno fica no mesmo horário da consulta.'}
              </Text>
            </>
          )}
        </Secao>

        <SeletorDeAviso
          dataHora={dataHora}
          valor={aviso}
          antecedenciaAtual={antecedenciaAtual}
          aoMudar={(minutos) => {
            setAviso(minutos);
            setAvisoAlterado(true);
          }}
        />

        <Secao>
          <Campo
            rotulo="Motivo (opcional)"
            value={motivo}
            onChangeText={setMotivo}
            placeholder="Ex.: check-up anual"
          />
          <Campo
            rotulo="Anotações (opcional)"
            value={anotacoes}
            onChangeText={setAnotacoes}
            placeholder="Orientações, medicamentos receitados, dúvidas para a próxima vez"
            multiline
          />
        </Secao>

        <View style={{ gap: 12, marginTop: 4 }}>
          <FaixaDeErro mensagem={erro} />
          <Botao titulo={rotuloDoBotao} onPress={aoSalvar} ocupado={ocupado} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Secao({ children }: { children: ReactNode }) {
  return <View style={estilos.secao}>{children}</View>;
}

/** Quantos minutos antes da consulta cai o aviso pendente; null sem aviso. */
export function antecedenciaDoAviso(consulta: DetalheDaConsulta): number | null {
  if (consulta.aviso?.estado !== 'PENDENTE') return null;
  return Math.round(
    (new Date(consulta.dataHora).getTime() - new Date(consulta.aviso.instante).getTime()) / 60_000,
  );
}

const estilos = StyleSheet.create({
  tela: {
    padding: espaco.tela,
    gap: 28,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  secao: { gap: 12 },
  duasColunas: { flexDirection: 'row', gap: 12 },
  sugestoes: { gap: 8, paddingHorizontal: espaco.tela },
  interruptor: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
