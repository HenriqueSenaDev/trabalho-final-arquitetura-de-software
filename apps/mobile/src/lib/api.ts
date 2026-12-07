import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { TipoDeRegistro } from '@/constants/tema';

import { ApiError, Opcoes, request } from './http-client';
import { sessao, SessaoDoAplicativo } from './sessao';

/**
 * Único ponto do app que conhece as rotas e os nomes da Core API (em
 * inglês, como nos diagramas). As telas usam os tipos em português daqui.
 */

export interface ItemDaLinhaDoTempo {
  tipo: TipoDeRegistro;
  /** Registro de origem: o retorno aponta para a consulta. */
  id: string;
  data: string;
  titulo: string;
  /** Local da consulta ou do exame; profissional do retorno; dose; valor da medição. */
  detalhe: string | null;
}

export interface PaginaLinhaDoTempo {
  proximos: ItemDaLinhaDoTempo[];
  passados: { mes: string; itens: ItemDaLinhaDoTempo[] }[];
  cursor: string | null;
}

export interface NovaConsulta {
  dataHora: string;
  especialidade: string;
  profissional?: string;
  local?: string;
  anotacoes?: string;
  retornoEm?: string;
  /** Minutos antes da consulta; ausente = sem aviso. */
  avisoMinutosAntes?: number;
}

/**
 * Correção parcial: campo ausente fica como está, `null` apaga um campo
 * opcional. Em `avisoMinutosAntes`, ausente mantém o aviso (numa remarcação,
 * com a mesma antecedência), `null` cancela e um número reagenda.
 */
export interface AlteracaoDeConsulta {
  dataHora?: string;
  especialidade?: string;
  profissional?: string | null;
  local?: string | null;
  anotacoes?: string | null;
  retornoEm?: string | null;
  avisoMinutosAntes?: number | null;
}

export interface AvisoDaConsulta {
  id: string;
  instante: string;
  /** PENDENTE: ativo e por vir. VENCIDO: ativo, mas o horário já passou. */
  estado: 'PENDENTE' | 'VENCIDO' | 'CANCELADO';
  versao: number;
}

export interface DetalheDaConsulta {
  id: string;
  dataHora: string;
  especialidade: string;
  profissional: string | null;
  local: string | null;
  anotacoes: string | null;
  retornoEm: string | null;
  registradaEm: string;
  aviso: AvisoDaConsulta | null;
}

export interface ResultadoDaConsulta {
  id: string;
  avisoAgendadoPara: string | null;
}

// ---------------------------------------------------------------------------
// Formato da Core API
// ---------------------------------------------------------------------------

type TimelineKind = 'CONSULTATION' | 'RETURN' | 'EXAM' | 'TREATMENT_START' | 'TREATMENT_END' | 'MEASUREMENT';

interface TimelineItem {
  id: string;
  originId: string;
  kind: TimelineKind;
  occurredAt: string;
  title: string;
  detail: string | null;
}

interface TimelinePage {
  upcoming: TimelineItem[];
  pastByMonth: { month: string; items: TimelineItem[] }[];
  nextCursor: string | null;
}

interface HealthRecordView {
  id: string;
  occurredAt: string;
  createdAt: string;
  professional: string | null;
  location: string | null;
  notes: string | null;
  consultation: { specialty: string; returnAt: string | null } | null;
}

interface ReminderView {
  id: string;
  startsAt: string;
  status: 'ACTIVE' | 'CANCELLED';
  version: number;
}

interface Session {
  token: string;
  holderId: string;
  holderName: string;
  deviceId: string;
}

const PARA_O_APP: Record<TimelineKind, TipoDeRegistro> = {
  CONSULTATION: 'CONSULTA',
  RETURN: 'RETORNO',
  EXAM: 'EXAME',
  TREATMENT_START: 'INICIO_TRATAMENTO',
  TREATMENT_END: 'FIM_TRATAMENTO',
  MEASUREMENT: 'MEDICAO',
};

const PARA_A_API = Object.fromEntries(
  Object.entries(PARA_O_APP).map(([api, app]) => [app, api]),
) as Record<TipoDeRegistro, TimelineKind>;

/**
 * O identificador do aparelho é o destino dos avisos. Na prova de conceito é
 * o desta execução do app; com expo-notifications passa a ser o push token,
 * sem mudança na API.
 */
const deviceId = `dev-${Platform.OS}-${Constants.sessionId}`;

/**
 * Chamada em nome do titular. Um 401 encerra a sessão local, e as rotas
 * protegidas levam de volta à tela Entrar.
 */
async function autenticado<T>(caminho: string, opcoes: Omit<Opcoes, 'token'> = {}): Promise<T> {
  const atual = sessao.atual();
  if (!atual) {
    throw new ApiError('Sua sessão terminou. Entre de novo.', 401);
  }
  try {
    return await request<T>(caminho, { ...opcoes, token: atual.token });
  } catch (falha) {
    if (falha instanceof ApiError && falha.status === 401 && sessao.atual() === atual) {
      sessao.encerrar();
    }
    throw falha;
  }
}

// ---------------------------------------------------------------------------
// Acesso à Conta: HoldersController
// ---------------------------------------------------------------------------

/** recover(proof, deviceId): a prova é e-mail e senha (RecoveryChannel da prova de conceito). */
export async function entrar(email: string, senha: string): Promise<SessaoDoAplicativo> {
  const resposta = await request<Session>('/holders/recover', {
    metodo: 'POST',
    corpo: { proof: { email, secret: senha }, deviceId },
  });
  return {
    token: resposta.token,
    deviceId: resposta.deviceId,
    titular: { id: resposta.holderId, nome: resposta.holderName },
  };
}

/**
 * Sai deste aparelho: encerra a sessão local na hora e revoga a do servidor,
 * para o token deixar de valer e o aparelho parar de receber avisos.
 */
export async function sair(): Promise<void> {
  const atual = sessao.atual();
  sessao.encerrar();
  if (atual) {
    await request(`/holders/me/devices/${encodeURIComponent(atual.deviceId)}`, {
      metodo: 'DELETE',
      token: atual.token,
    }).catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------
// Histórico: HealthRecordsController; aviso: RemindersController
// ---------------------------------------------------------------------------

export async function registrarConsulta(consulta: NovaConsulta): Promise<ResultadoDaConsulta> {
  const { record, reminder } = await autenticado<{ record: HealthRecordView; reminder: ReminderView | null }>(
    '/health-records',
    {
      metodo: 'POST',
      corpo: {
        specialty: consulta.especialidade,
        occurredAt: consulta.dataHora,
        professional: consulta.profissional,
        location: consulta.local,
        notes: consulta.anotacoes,
        returnAt: consulta.retornoEm,
        reminder:
          consulta.avisoMinutosAntes === undefined ? undefined : { minutesBefore: consulta.avisoMinutosAntes },
      },
    },
  );
  return { id: record.id, avisoAgendadoPara: avisoAtivo(reminder) };
}

/** Detalhe da consulta e, à parte, o lembrete dela (GET /reminders?originId=). */
export async function detalharConsulta(id: string): Promise<DetalheDaConsulta> {
  const [registro, lembretes] = await Promise.all([
    autenticado<HealthRecordView>(`/health-records/${id}`),
    autenticado<ReminderView[]>(`/reminders?originId=${id}`),
  ]);
  const lembrete = lembretes[0] ?? null;
  return {
    id: registro.id,
    dataHora: registro.occurredAt,
    especialidade: registro.consultation?.specialty ?? '',
    profissional: registro.professional,
    local: registro.location,
    anotacoes: registro.notes,
    retornoEm: registro.consultation?.returnAt ?? null,
    registradaEm: registro.createdAt,
    aviso: lembrete && {
      id: lembrete.id,
      instante: lembrete.startsAt,
      versao: lembrete.version,
      estado:
        lembrete.status === 'CANCELLED'
          ? 'CANCELADO'
          : new Date(lembrete.startsAt).getTime() > Date.now()
            ? 'PENDENTE'
            : 'VENCIDO',
    },
  };
}

export async function alterarConsulta(id: string, alteracao: AlteracaoDeConsulta): Promise<ResultadoDaConsulta> {
  const { avisoMinutosAntes, ...campos } = alteracao;
  const { record, reminder } = await autenticado<{ record: HealthRecordView; reminder: ReminderView | null }>(
    `/health-records/${id}`,
    {
      metodo: 'PATCH',
      corpo: {
        occurredAt: campos.dataHora,
        specialty: campos.especialidade,
        professional: campos.profissional,
        location: campos.local,
        notes: campos.anotacoes,
        returnAt: campos.retornoEm,
        reminder:
          avisoMinutosAntes === undefined
            ? undefined
            : avisoMinutosAntes === null
              ? null
              : { minutesBefore: avisoMinutosAntes },
      },
    },
  );
  return { id: record.id, avisoAgendadoPara: avisoAtivo(reminder) };
}

export function excluirConsulta(id: string): Promise<void> {
  return autenticado(`/health-records/${id}`, { metodo: 'DELETE' });
}

function avisoAtivo(reminder: ReminderView | null): string | null {
  return reminder?.status === 'ACTIVE' ? reminder.startsAt : null;
}

// ---------------------------------------------------------------------------
// Linha do Tempo: TimelineController
// ---------------------------------------------------------------------------

/**
 * "Próximos" vem só na primeira página; o `cursor` continua o passado.
 * `tipos` filtra no servidor (a tela Consultas pede só consultas).
 */
export async function carregarLinhaDoTempo(
  filtro: { tipos?: TipoDeRegistro[]; cursor?: string | null } = {},
): Promise<PaginaLinhaDoTempo> {
  const parametros = new URLSearchParams({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (filtro.tipos?.length) parametros.set('kinds', filtro.tipos.map((tipo) => PARA_A_API[tipo]).join(','));
  if (filtro.cursor) parametros.set('cursor', filtro.cursor);

  const pagina = await autenticado<TimelinePage>(`/timeline?${parametros.toString()}`);
  const item = (origem: TimelineItem): ItemDaLinhaDoTempo => ({
    tipo: PARA_O_APP[origem.kind],
    id: origem.originId,
    data: origem.occurredAt,
    titulo: origem.title,
    detalhe: origem.detail,
  });
  return {
    proximos: pagina.upcoming.map(item),
    passados: pagina.pastByMonth.map((grupo) => ({ mes: grupo.month, itens: grupo.items.map(item) })),
    cursor: pagina.nextCursor,
  };
}

// ---------------------------------------------------------------------------
// Histórico: exames e anexos (HealthRecordsController → RequestAttachmentUpload,
// FinalizeExam, OpenAttachment; Adaptador de anexos)
// ---------------------------------------------------------------------------

export interface ArquivoEscolhido {
  uri: string;
  nome: string;
  tipo: string;
  tamanho: number;
}

export interface NovoExame {
  nome: string;
  dataHora: string;
  profissional?: string;
  local?: string;
  anotacoes?: string;
  arquivos: ArquivoEscolhido[];
}

export interface AnexoDoExame {
  id: string;
  nome: string;
  tipo: string;
  tamanho: number;
}

export interface DetalheDoExame {
  id: string;
  nome: string;
  dataHora: string;
  profissional: string | null;
  local: string | null;
  anotacoes: string | null;
  registradoEm: string;
  anexos: AnexoDoExame[];
}

interface AttachmentView {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

interface ExamView {
  id: string;
  title: string;
  occurredAt: string;
  createdAt: string;
  professional: string | null;
  location: string | null;
  notes: string | null;
  attachments: AttachmentView[];
}

/** Tipos e tamanho aceitos pela regra de anexo da API (HealthRecord.checkAttachment). */
export const TIPOS_DE_ANEXO = ['application/pdf', 'image/jpeg', 'image/png'];
export const TAMANHO_MAXIMO_DO_ANEXO = 20 * 1024 * 1024;
export const ANEXOS_POR_EXAME = 10;

/**
 * Registra o exame: pede uma URL temporária por arquivo, envia cada arquivo
 * direto ao armazenamento de anexos e finaliza o exame com as chaves. A API
 * confere posse, tamanho e conteúdo de cada arquivo antes de gravar.
 */
export async function registrarExame(exame: NovoExame): Promise<DetalheDoExame> {
  const arquivos = [];
  for (const arquivo of exame.arquivos) {
    const envio = await autenticado<{ key: string; url: string }>('/health-records/uploads', {
      metodo: 'POST',
      corpo: { fileName: arquivo.nome, mimeType: arquivo.tipo, sizeBytes: arquivo.tamanho },
    });
    await enviarArquivo(envio.url, arquivo);
    arquivos.push({ key: envio.key, fileName: arquivo.nome });
  }
  const registro = await autenticado<ExamView>('/health-records/exams', {
    metodo: 'POST',
    corpo: {
      title: exame.nome,
      occurredAt: exame.dataHora,
      professional: exame.profissional,
      location: exame.local,
      notes: exame.anotacoes,
      files: arquivos,
    },
  });
  return paraExame(registro);
}

export async function detalharExame(id: string): Promise<DetalheDoExame> {
  return paraExame(await autenticado<ExamView>(`/health-records/${id}`));
}

/** URL temporária de leitura de um anexo do próprio titular. */
export async function enderecoDoAnexo(id: string): Promise<string> {
  const { url } = await autenticado<{ url: string }>(`/health-records/attachments/${id}`);
  return url;
}

async function enviarArquivo(url: string, arquivo: ArquivoEscolhido): Promise<void> {
  try {
    const conteudo = await (await fetch(arquivo.uri)).blob();
    const resposta = await fetch(url, { method: 'PUT', headers: { 'Content-Type': arquivo.tipo }, body: conteudo });
    if (resposta.ok) return;
  } catch {
    // cai na mensagem abaixo
  }
  throw new ApiError(`Não foi possível enviar ${arquivo.nome}. Tente de novo.`, 0);
}

function paraExame(registro: ExamView): DetalheDoExame {
  return {
    id: registro.id,
    nome: registro.title,
    dataHora: registro.occurredAt,
    profissional: registro.professional,
    local: registro.location,
    anotacoes: registro.notes,
    registradoEm: registro.createdAt,
    anexos: registro.attachments.map((anexo) => ({
      id: anexo.id,
      nome: anexo.fileName,
      tipo: anexo.mimeType,
      tamanho: anexo.sizeBytes,
    })),
  };
}

// ---------------------------------------------------------------------------
// Histórico: tratamentos (SaveTreatmentUseCase, que pede os avisos de dose a Lembretes)
// ---------------------------------------------------------------------------

export interface DadosDoTratamento {
  nome: string;
  dose?: string;
  intervaloMinutos: number;
  inicio: string;
  termino?: string;
}

export interface ResultadoDoTratamento {
  id: string;
  /** Próximo aviso de dose; null quando não há aviso ativo. */
  proximoAviso: string | null;
}

interface TreatmentView {
  id: string;
}

export async function registrarTratamento(dados: DadosDoTratamento): Promise<ResultadoDoTratamento> {
  return salvarTratamento('/treatments', 'POST', dados);
}

/** Revisão: a API recebe o tratamento inteiro e reagenda os avisos numa versão nova. */
export async function revisarTratamento(id: string, dados: DadosDoTratamento): Promise<ResultadoDoTratamento> {
  return salvarTratamento(`/treatments/${id}`, 'PUT', dados);
}

export async function encerrarTratamento(id: string, em: string): Promise<void> {
  await autenticado(`/treatments/${id}/close`, { metodo: 'POST', corpo: { closeAt: em } });
}

async function salvarTratamento(
  caminho: string,
  metodo: 'POST' | 'PUT',
  dados: DadosDoTratamento,
): Promise<ResultadoDoTratamento> {
  const { treatment, reminder } = await autenticado<{ treatment: TreatmentView; reminder: ReminderView | null }>(
    caminho,
    {
      metodo,
      corpo: {
        name: dados.nome,
        dosage: dados.dose,
        intervalMinutes: dados.intervaloMinutos,
        startsAt: dados.inicio,
        endsAt: dados.termino,
      },
    },
  );
  return { id: treatment.id, proximoAviso: avisoAtivo(reminder) };
}

// ---------------------------------------------------------------------------
// Indicadores: IndicatorsController
// ---------------------------------------------------------------------------

export interface Medicao {
  id: string;
  tipo: string;
  valor: number;
  unidade: string;
  medidaEm: string;
}

interface IndicatorView {
  id: string;
  type: string;
  reading: { value: number | string; unit: string };
  measuredAt: string;
}

export async function registrarMedicao(medicao: Omit<Medicao, 'id'>): Promise<Medicao> {
  return paraMedicao(
    await autenticado<IndicatorView>('/indicators', {
      metodo: 'POST',
      corpo: { type: medicao.tipo, value: medicao.valor, unit: medicao.unidade, measuredAt: medicao.medidaEm },
    }),
  );
}

/** Evolução por período: sem filtro, todas as medições do titular. */
export async function listarMedicoes(filtro: { tipo?: string; de?: string; ate?: string } = {}): Promise<Medicao[]> {
  const parametros = new URLSearchParams();
  if (filtro.tipo) parametros.set('type', filtro.tipo);
  if (filtro.de) parametros.set('from', filtro.de);
  if (filtro.ate) parametros.set('to', filtro.ate);
  const consulta = parametros.toString();
  const lista = await autenticado<IndicatorView[]>(`/indicators${consulta ? `?${consulta}` : ''}`);
  return lista.map(paraMedicao);
}

function paraMedicao(indicador: IndicatorView): Medicao {
  return {
    id: indicador.id,
    tipo: indicador.type,
    valor: Number(indicador.reading.value),
    unidade: indicador.reading.unit,
    medidaEm: indicador.measuredAt,
  };
}

// ---------------------------------------------------------------------------
// Lembretes: RemindersController (Schedule, Reschedule, Cancel, List)
// ---------------------------------------------------------------------------

export type OrigemDoLembrete = 'CONSULTA' | 'TRATAMENTO' | 'AVULSO';

export interface Lembrete {
  id: string;
  titulo: string;
  origem: OrigemDoLembrete;
  periodico: boolean;
  inicio: string;
  intervaloMinutos: number | null;
  termino: string | null;
  ativo: boolean;
  versao: number;
}

export interface NovoLembrete {
  titulo: string;
  inicio: string;
  /** Ausente: aviso único. */
  intervaloMinutos?: number;
  termino?: string;
}

interface ReminderFullView extends ReminderView {
  title: string;
  kind: 'CONSULTATION' | 'TREATMENT' | 'GENERIC';
  frequency: 'SINGLE' | 'PERIODIC';
  intervalMinutes: number | null;
  endsAt: string | null;
}

const ORIGEM: Record<ReminderFullView['kind'], OrigemDoLembrete> = {
  CONSULTATION: 'CONSULTA',
  TREATMENT: 'TRATAMENTO',
  GENERIC: 'AVULSO',
};

export async function listarLembretes(): Promise<Lembrete[]> {
  return (await autenticado<ReminderFullView[]>('/reminders')).map(paraLembrete);
}

export async function criarLembrete(lembrete: NovoLembrete): Promise<Lembrete> {
  return paraLembrete(
    await autenticado<ReminderFullView>('/reminders', {
      metodo: 'POST',
      corpo: {
        title: lembrete.titulo,
        startsAt: lembrete.inicio,
        frequency: lembrete.intervaloMinutos ? 'PERIODIC' : 'SINGLE',
        intervalMinutes: lembrete.intervaloMinutos,
        endsAt: lembrete.termino,
      },
    }),
  );
}

export async function reagendarLembrete(id: string, inicio: string): Promise<Lembrete> {
  return paraLembrete(
    await autenticado<ReminderFullView>(`/reminders/${id}/reschedule`, { metodo: 'PATCH', corpo: { startsAt: inicio } }),
  );
}

export async function cancelarLembrete(id: string): Promise<void> {
  await autenticado(`/reminders/${id}/cancel`, { metodo: 'PATCH' });
}

function paraLembrete(lembrete: ReminderFullView): Lembrete {
  return {
    id: lembrete.id,
    titulo: lembrete.title,
    origem: ORIGEM[lembrete.kind],
    periodico: lembrete.frequency === 'PERIODIC',
    inicio: lembrete.startsAt,
    intervaloMinutos: lembrete.intervalMinutes,
    termino: lembrete.endsAt,
    ativo: lembrete.status === 'ACTIVE',
    versao: lembrete.version,
  };
}

// ---------------------------------------------------------------------------
// Recuperação de dados: RecoveryController (RestoreBundleUseCase → serviço de backup)
// ---------------------------------------------------------------------------

export interface ResultadoDaRecuperacao {
  pontoDeRecuperacao: string;
  restauradoEm: string;
  registros: number;
  anexos: number;
}

/** Substitui o histórico atual pelo do ponto de recuperação indicado. */
export async function recuperarDados(pontoDeRecuperacao: string): Promise<ResultadoDaRecuperacao> {
  const resultado = await autenticado<{
    bundleId?: string;
    restoredAt?: string;
    records?: number;
    attachments?: number;
  }>(`/recovery/bundles/${encodeURIComponent(pontoDeRecuperacao)}/restore`, { metodo: 'POST' });
  return {
    pontoDeRecuperacao: resultado.bundleId ?? pontoDeRecuperacao,
    restauradoEm: resultado.restoredAt ?? new Date().toISOString(),
    registros: resultado.records ?? 0,
    anexos: resultado.attachments ?? 0,
  };
}

/** Mensagem para mostrar ao titular, qualquer que seja a falha. */
export function mensagemDaFalha(falha: unknown): string {
  return falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.';
}
