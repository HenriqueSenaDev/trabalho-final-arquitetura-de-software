function integer(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw ? Number(raw) : fallback;
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Variável ${name} inválida: ${raw}`);
  }
  return value;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  return value;
}

export function readConfiguration() {
  const encryptionKey = Buffer.from(required('BACKUP_ENCRYPTION_KEY'), 'base64');
  if (encryptionKey.length !== 32) {
    throw new Error('BACKUP_ENCRYPTION_KEY precisa ter 32 bytes em base64 (openssl rand -base64 32).');
  }
  return {
    port: integer('BACKUP_PORT', 3200),
    host: process.env.BACKUP_HOST || '127.0.0.1',
    token: process.env.BACKUP_SERVICE_TOKEN ?? '',
    intervalMinutes: integer('BACKUP_INTERVAL_MINUTES', 24 * 60),
    runOnStart: process.env.BACKUP_RUN_ON_START === 'true',
    encryptionKey,
    // Armazenamento de anexos: o bucket operacional da Core API.
    attachments: {
      endpoint: process.env.STORAGE_ENDPOINT,
      region: process.env.STORAGE_REGION || 'us-east-1',
      bucket: required('STORAGE_BUCKET'),
      accessKeyId: required('STORAGE_ACCESS_KEY'),
      secretAccessKey: required('STORAGE_SECRET_KEY'),
    },
    // Repositório de backup: serviço de armazenamento separado (C1/C2).
    repository: {
      endpoint: process.env.BACKUP_STORAGE_ENDPOINT,
      region: process.env.BACKUP_STORAGE_REGION || 'us-east-1',
      bucket: required('BACKUP_STORAGE_BUCKET'),
      accessKeyId: required('BACKUP_STORAGE_ACCESS_KEY'),
      secretAccessKey: required('BACKUP_STORAGE_SECRET_KEY'),
    },
  };
}
