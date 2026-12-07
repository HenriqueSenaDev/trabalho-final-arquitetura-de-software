/** Porta: leitura e restauração dos anexos de um titular no armazenamento operacional. */
export abstract class BackupAttachmentStore {
  /** Conteúdo do anexo, ou null se o objeto não existe mais. */
  abstract read(storageKey: string): Promise<Buffer | null>;
  abstract restore(storageKey: string, content: Buffer): Promise<void>;
}
