/** De onde vem cada acontecimento: Histórico (consulta, retorno, exame, tratamento) ou Indicadores. */
export const TIMELINE_KINDS = [
  'CONSULTATION',
  'RETURN',
  'EXAM',
  'TREATMENT_START',
  'TREATMENT_END',
  'MEASUREMENT',
] as const;

export type TimelineKind = (typeof TIMELINE_KINDS)[number];

/**
 * Tipo de saída: um acontecimento confirmado. Não é uma entidade gravada:
 * é lido na hora dos registros de origem. `originId` é o registro que o
 * gerou (o retorno aponta para a consulta).
 */
export interface TimelineItem {
  id: string;
  originId: string;
  kind: TimelineKind;
  occurredAt: Date;
  title: string;
  detail: string | null;
}
