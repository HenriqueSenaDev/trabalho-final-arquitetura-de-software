import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(__dirname, '..', '..', 'src');

/** Grupos do C4 que são domínio e casos de uso: não conhecem framework, banco nem HTTP. */
const INNER = ['acesso-conta', 'historico', 'lembretes', 'indicadores', 'linha-do-tempo'];
/** Portas e casos de uso que moram em grupos de borda. */
const INNER_FILES = [
  'comunicacao-worker/reminder-worker.gateway.ts',
  'comunicacao-worker/reminder-changed-event.ts',
  'recuperacao-dados/backup.gateway.ts',
  'recuperacao-dados/restore-bundle.use-case.ts',
];
const FRAMEWORKS = ['@nestjs/', '@personal-health/database', 'express', '@aws-sdk/'];
const ADAPTERS = [
  'entrada-http',
  'persistencia-sessoes',
  'canal-recuperacao',
  'adaptador-persistencia',
  'adaptador-anexos',
  'leitura-historico',
  'persistencia-lembretes',
  'infra/database.module',
  'http-reminder-worker.gateway',
  'http-backup.gateway',
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : path.endsWith('.ts') ? [path] : [];
  });
}

const inner = files(SRC)
  .map((path) => relative(SRC, path))
  .filter((path) => INNER.includes(path.split('/')[0]) || INNER_FILES.includes(path));

function imports(path: string): string[] {
  const source = readFileSync(join(SRC, path), 'utf8');
  return [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
}

describe('Regras de dependência (Clean Architecture)', () => {
  it.each(inner)('%s não importa framework, banco nem HTTP', (path) => {
    expect(imports(path).filter((name) => FRAMEWORKS.some((framework) => name.startsWith(framework)))).toEqual([]);
  });

  it.each(inner)('%s não depende de adaptadores', (path) => {
    expect(imports(path).filter((name) => ADAPTERS.some((adapter) => name.includes(adapter)))).toEqual([]);
  });
});
