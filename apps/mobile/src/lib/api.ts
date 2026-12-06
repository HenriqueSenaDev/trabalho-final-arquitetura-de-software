import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { ApiError, Opcoes, request } from './http-client';
import { sessao, SessaoDoAplicativo } from './sessao';

export type TipoDeItem = 'CONSULTA' | 'RETORNO';

export interface ItemDaLinhaDoTempo {
  tipo: TipoDeItem;
  id: string;
  data: string;
  titulo: string;
  /** Local, na consulta; profissional, no retorno. */
  detalhe: string | null;
}

export interface PaginaLinhaDoTempo {
  proximos: ItemDaLinhaDoTempo[];
  passados: { mes: string; itens: ItemDaLinhaDoTempo[] }[];
  cursor: string | null;
}

export type Lembrete = { antecedenciaMinutos: number };

export interface NovaConsulta {
  /** Gerado no aparelho: repetir o envio não duplica a consulta. */
  id: string;
  dataHora: string;
  especialidade: string;
  profissional?: string;
  local?: string;
  motivo?: string;
  anotacoes?: string;
  retornoEm?: string;
  lembrete?: Lembrete;
}

/**
 * Correção parcial: campo ausente fica como está, `null` apaga um campo
 * opcional. Em `lembrete`, ausente mantém o aviso (numa remarcação, com a
 * mesma antecedência), `null` cancela e um objeto reagenda.
 */
export interface AlteracaoDeConsulta {
  dataHora?: string;
  especialidade?: string;
  profissional?: string | null;
  local?: string | null;
  motivo?: string | null;
  anotacoes?: string | null;
  retornoEm?: string | null;
  lembrete?: Lembrete | null;
}

export interface AvisoDaConsulta {
  instante: string;
  estado: 'PENDENTE' | 'ENVIADO' | 'CANCELADO' | 'FALHOU';
  versao: number;
}

export interface DetalheDaConsulta {
  id: string;
  dataHora: string;
  especialidade: string;
  profissional: string | null;
  local: string | null;
  motivo: string | null;
  anotacoes: string | null;
  retornoEm: string | null;
  registradaEm: string;
  aviso: AvisoDaConsulta | null;
}

export interface ResultadoDaConsulta {
  id: string;
  avisoAgendadoPara: string | null;
}

/**
 * Na prova de conceito o token de entrega é o identificador desta execução
 * do app. Com expo-notifications ele passa a ser o push token do aparelho,
 * sem mudança na API.
 */
const tokenDeEntrega = `dev-${Platform.OS}-${Constants.sessionId}`;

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

export function entrar(email: string, senha: string): Promise<SessaoDoAplicativo> {
  return request('/sessoes', {
    metodo: 'POST',
    corpo: { email, senha, dispositivo: Platform.OS, tokenEntrega: tokenDeEntrega },
  });
}

/**
 * Sai deste aparelho: encerra a sessão local na hora e revoga a do servidor,
 * para o token deixar de valer e o aparelho parar de receber avisos.
 */
export async function sair(): Promise<void> {
  const atual = sessao.atual();
  sessao.encerrar();
  if (atual) {
    await request(`/sessoes/${atual.sessaoId}`, { metodo: 'DELETE', token: atual.token }).catch(
      () => undefined,
    );
  }
}

export function registrarConsulta(consulta: NovaConsulta): Promise<ResultadoDaConsulta> {
  return autenticado('/consultas', { metodo: 'POST', corpo: consulta });
}

export function detalharConsulta(id: string): Promise<DetalheDaConsulta> {
  return autenticado(`/consultas/${id}`);
}

export function alterarConsulta(
  id: string,
  alteracao: AlteracaoDeConsulta,
): Promise<ResultadoDaConsulta> {
  return autenticado(`/consultas/${id}`, { metodo: 'PATCH', corpo: alteracao });
}

export function excluirConsulta(id: string): Promise<void> {
  return autenticado(`/consultas/${id}`, { metodo: 'DELETE' });
}

/**
 * Linha do tempo do titular. "Próximos" vem só na primeira página; o
 * `cursor` continua o passado. `tipos` filtra (a tela Consultas pede só
 * `CONSULTA`).
 */
export function carregarLinhaDoTempo(
  filtro: { tipos?: TipoDeItem[]; cursor?: string | null } = {},
): Promise<PaginaLinhaDoTempo> {
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parametros = new URLSearchParams({ fuso });
  if (filtro.tipos?.length) parametros.set('tipos', filtro.tipos.join(','));
  if (filtro.cursor) parametros.set('cursor', filtro.cursor);
  return autenticado(`/linha-do-tempo?${parametros.toString()}`);
}

/** Mensagem para mostrar ao titular, qualquer que seja a falha. */
export function mensagemDaFalha(falha: unknown): string {
  return falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.';
}
