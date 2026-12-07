import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Server } from 'node:http';
import { BACKUP_RECOVERIES_PATH } from '@personal-health/contracts';
import { BackupRecoveryController } from '../../src/entrada-http/backup-recovery.controller';
import { CreateBundleUseCase } from '../../src/gerenciador/create-bundle.use-case';
import { RecoverBundleUseCase } from '../../src/gerenciador/recover-bundle.use-case';
import { ANA, Attachments, BRUNO, Bundles, Records, recordsWith } from './em-memoria';

let server: Server;
let url: string;
let bundleId: string;

before(async () => {
  const records = new Records({ [ANA]: recordsWith([]) });
  const attachments = new Attachments();
  const bundles = new Bundles();
  ({ bundleId } = await new CreateBundleUseCase(records, attachments, bundles).execute(ANA));
  server = new BackupRecoveryController(new RecoverBundleUseCase(records, attachments, bundles), 'segredo').listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}${BACKUP_RECOVERIES_PATH}`;
});

after(() => server.close());

const post = (body: unknown, token = 'segredo') =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

test('restaura e responde com o contrato RestoreBundleResponse', async () => {
  const response = await post({ holderId: ANA, bundleId });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.bundleId, bundleId);
  assert.equal(body.records, 2);
  assert.equal(typeof body.restoredAt, 'string');
});

test('sem o segredo da Core API: 401', async () => {
  assert.equal((await post({ holderId: ANA, bundleId }, 'errado')).status, 401);
});

test('bundle de outro titular: 404; corpo inválido: 400', async () => {
  assert.equal((await post({ holderId: BRUNO, bundleId })).status, 404);
  assert.equal((await post({ holderId: ANA })).status, 400);
  assert.equal((await post({ holderId: ANA, bundleId: '../x' })).status, 400);
});
