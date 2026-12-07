import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

/** O Gerenciador de bundles (casos de uso e portas) não conhece banco, S3, HTTP nem adaptadores. */
const DIR = join(__dirname, '..', '..', 'src', 'gerenciador');
const FORBIDDEN = ['@personal-health/database', '@aws-sdk/', 'node:http', '../adaptadores', '../entrada-http', '../agendador'];

for (const file of readdirSync(DIR)) {
  test(`gerenciador/${file} só depende de domínio`, () => {
    const source = readFileSync(join(DIR, file), 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    assert.deepEqual(imports.filter((name) => FORBIDDEN.some((f) => name.startsWith(f))), []);
  });
}
