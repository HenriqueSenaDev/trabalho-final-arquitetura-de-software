import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BundleIntegrityError, BundleNotFoundError, InvalidRequestError } from '../../src/gerenciador/bundle';
import { CreateBundleUseCase } from '../../src/gerenciador/create-bundle.use-case';
import { RecoverBundleUseCase } from '../../src/gerenciador/recover-bundle.use-case';
import { ANA, Attachments, BRUNO, Bundles, Records, recordsWith } from './em-memoria';

async function backedUp() {
  const records = new Records({ [ANA]: recordsWith(['ana/k1']) });
  const attachments = new Attachments(new Map([['ana/k1', Buffer.from('pdf')]]));
  const bundles = new Bundles();
  const { bundleId } = await new CreateBundleUseCase(records, attachments, bundles).execute(ANA, new Date('2026-12-01T00:00:00Z'));
  return { records, attachments, bundles, bundleId, recover: new RecoverBundleUseCase(records, attachments, bundles) };
}

test('restaura anexos e registros do bundle do próprio titular', async () => {
  const { records, attachments, bundleId, recover } = await backedUp();
  records.data[ANA] = { healthRecords: [], treatments: [], indicators: [] };
  attachments.objects.clear();

  const result = await recover.execute({ holderId: ANA, bundleId });

  assert.equal(result.bundleId, bundleId);
  assert.equal(result.records, 2);
  assert.equal(result.attachments, 1);
  assert.equal(attachments.objects.get('ana/k1')?.toString(), 'pdf');
  assert.equal(records.data[ANA].healthRecords[0].attachments[0].storageKey, 'ana/k1');
});

test('anexos são restaurados antes dos registros', async () => {
  const { records, attachments, bundleId, recover } = await backedUp();
  const order: string[] = [];
  const restoreRecords = records.restore.bind(records);
  const restoreAttachment = attachments.restore.bind(attachments);
  records.restore = async (...args) => { order.push('registros'); return restoreRecords(...args); };
  attachments.restore = async (...args) => { order.push('anexo'); return restoreAttachment(...args); };

  await recover.execute({ holderId: ANA, bundleId });
  assert.deepEqual(order, ['anexo', 'registros']);
});

test('bundle de outro titular é tratado como inexistente', async () => {
  const { bundleId, recover, records } = await backedUp();
  await assert.rejects(recover.execute({ holderId: BRUNO, bundleId }), BundleNotFoundError);
  assert.equal(records.restored.length, 0);
});

test('anexo corrompido: nada é restaurado', async () => {
  const { bundles, bundleId, recover, records, attachments } = await backedUp();
  bundles.items[0].attachments[0].content = Buffer.from('xxx');
  await assert.rejects(recover.execute({ holderId: ANA, bundleId }), BundleIntegrityError);
  assert.equal(records.restored.length, 0);
  assert.equal(attachments.restored.length, 0);
});

test('identificadores fora do formato são recusados antes de buscar o bundle', async () => {
  const { recover } = await backedUp();
  await assert.rejects(recover.execute({ holderId: ANA, bundleId: '../outro' }), InvalidRequestError);
  await assert.rejects(recover.execute({ holderId: 'nao-uuid', bundleId: '20261201T000000000Z' }), InvalidRequestError);
});
