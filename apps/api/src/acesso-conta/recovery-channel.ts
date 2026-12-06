/**
 * Prova apresentada para recuperar o acesso. No diagrama o canal é uma
 * lacuna (e-mail ou SMS); aqui a prova é e-mail + segredo, e o adaptador
 * decide o que é o segredo.
 */
export interface RecoveryProof {
  email: string;
  secret: string;
}

/** Porta: confere a prova e devolve o titular, ou null se ela não confere. */
export abstract class RecoveryChannel {
  abstract verify(proof: RecoveryProof): Promise<string | null>;
}
