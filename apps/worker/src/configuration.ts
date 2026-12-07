function integer(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw ? Number(raw) : fallback;
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Variável ${name} inválida: ${raw}`);
  }
  return value;
}

export function readConfiguration() {
  const configuration = {
    port: integer('WORKER_PORT', 3100),
    host: process.env.WORKER_HOST || '127.0.0.1',
    dispatchIntervalMs: integer('DISPATCH_INTERVAL_MS', 2000),
    batch: integer('DISPATCH_BATCH', 20),
    reservationSeconds: integer('DISPATCH_RESERVATION_SECONDS', 60),
    maxAttempts: integer('DISPATCH_MAX_ATTEMPTS', 5),
    retryBaseSeconds: integer('DISPATCH_RETRY_BASE_SECONDS', 30),
    provider: process.env.NOTIFICATION_PROVIDER || 'console',
    providerUrl: process.env.NOTIFICATION_PROVIDER_URL ?? '',
    providerToken: process.env.NOTIFICATION_PROVIDER_TOKEN ?? '',
    providerTimeoutSeconds: integer('NOTIFICATION_PROVIDER_TIMEOUT_SECONDS', 10),
  };
  // A reserva precisa durar mais que o envio mais lento, senão outra réplica pega o mesmo aviso.
  if (configuration.reservationSeconds < 2 * configuration.providerTimeoutSeconds) {
    throw new Error('DISPATCH_RESERVATION_SECONDS precisa ser pelo menos o dobro de NOTIFICATION_PROVIDER_TIMEOUT_SECONDS.');
  }
  return configuration;
}
