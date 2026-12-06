/** Registro em JSON, uma linha por evento. */
function write(level: 'info' | 'warn' | 'error', message: string, data: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ at: new Date().toISOString(), level, message, ...data });
  if (level === 'error') console.error(line);
  else console.log(line);
}

export const log = {
  info: (message: string, data?: Record<string, unknown>) => write('info', message, data),
  warn: (message: string, data?: Record<string, unknown>) => write('warn', message, data),
  error: (message: string, data?: Record<string, unknown>) => write('error', message, data),
};
