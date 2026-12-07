import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CreateBundleUseCase } from '../../src/gerenciador/create-bundle.use-case';
import { isBundleId } from '../../src/gerenciador/bundle';
import { ANA, Attachments, BRUNO, Bundles, Records, recordsWith } from './em-memoria';

const NOW = new Date('2026-12-06T22:15:00.123Z');

test('gera um bundle do titular com registros e o conteúdo de cada anexo', async () => {
  const records = new Records({ [ANA]: recordsWith(['ana/k1']) });
  const attachments = new Attachments(new Map([['ana/k1', Buffer.from('pdf')]]));
  const bundles = new Bundles();

  const result = await new CreateBundleUseCase(records, attachments, bundles).execute(ANA, NOW);

  assert.equal(result.bundleId, '20261206T221500123Z');
  assert.ok(isBundleId(result.bundleId));
  assert.equal(result.records, 2);
  assert.equal(result.attachments, 1);
  const [bundle] = bundles.items;
  assert.equal(bundle.holderId, ANA);
  assert.equal(bundle.attachments[0].content.toString(), 'pdf');
  assert.match(bundle.attachments[0].sha256, /^[0-9a-f]{64}$/);
});

test('anexo ausente no armazenamento não impede o bundle e é informado', async () => {
  const records = new Records({ [ANA]: recordsWith(['ana/sumiu']) });
  const result = await new CreateBundleUseCase(records, new Attachments(), new Bundles()).execute(ANA, NOW);
  assert.equal(result.attachments, 0);
  assert.deepEqual(result.missingAttachments, ['ana/sumiu']);
});

test('geração periódica: um bundle por titular, e a falha de um não para os outros', async () => {
  const records = new Records({ [ANA]: recordsWith([]), [BRUNO]: recordsWith([]) });
  const original = records.read.bind(records);
  records.read = async (holderId: string) => {
    if (holderId === ANA) throw new Error('banco fora');
    return original(holderId);
  };
  const bundles = new Bundles();

  const { created, failed } = await new CreateBundleUseCase(records, new Attachments(), bundles).executeForAll(NOW);

  assert.deepEqual(created.map((b) => b.holderId), [BRUNO]);
  assert.deepEqual(failed.map((f) => f.holderId), [ANA]);
  assert.equal(bundles.items.length, 1);
});
