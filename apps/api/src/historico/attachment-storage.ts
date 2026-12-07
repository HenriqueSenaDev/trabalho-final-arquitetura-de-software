export interface SignedUrl {
  url: string;
  expiresAt: Date;
}

/** Objeto conferido no armazenamento: o tipo vem do conteúdo do arquivo, não do que o cliente declarou. */
export interface VerifiedObject {
  key: string;
  sizeBytes: number;
  mimeType: string | null;
}

/** Porta: arquivos privados dos exames. Só se acessa por URL temporária. */
export abstract class AttachmentStorage {
  abstract createUploadUrl(key: string, mimeType: string): Promise<SignedUrl>;
  abstract inspect(key: string): Promise<VerifiedObject | null>;
  abstract createDownloadUrl(key: string): Promise<SignedUrl>;
  abstract remove(keys: string[]): Promise<void>;
}
