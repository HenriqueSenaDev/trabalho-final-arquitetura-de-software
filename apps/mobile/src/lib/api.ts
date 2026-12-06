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

/** Mensagem para mostrar ao titular, qualquer que seja a falha. */
export function mensagemDaFalha(falha: unknown): string {
  return falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.';
}
