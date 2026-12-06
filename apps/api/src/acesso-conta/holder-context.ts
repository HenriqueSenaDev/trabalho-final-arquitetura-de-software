/** Quem está chamando: o titular e o aparelho da sessão. Vem sempre da sessão, nunca do corpo. */
export interface HolderContext {
  holderId: string;
  holderName: string;
  deviceId: string;
}

/** Sessão aberta para um aparelho. O token só existe em claro nesta resposta. */
export interface Session extends HolderContext {
  token: string;
}
