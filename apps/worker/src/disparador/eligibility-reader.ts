import { ScheduledNotification } from './scheduled-notification';

export type Eligibility =
  | { eligible: true; destinations: string[] }
  | { eligible: false; reason: string };

/** Porta: confere se origem, versão, estado e destino ainda permitem o envio. */
export abstract class EligibilityReader {
  abstract check(notification: ScheduledNotification): Promise<Eligibility>;
}
