import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { S3Bucket } from '../../src/adaptadores/s3-client';
import { S3BundleStore } from '../../src/adaptadores/s3-bundle.store';
import { ANA, recordsWith } from './em-memoria';

class FakeBucket {
  objects = new Map<string, Buffer>();
  async get(key: string) {
    return this.objects.get(key) ?? null;
  }
  async put(key: string, body: Buffer) {
    this.objects.set(key, body);
  }
}

const bundle = {
  id: '20261206T221500123Z',
  holderId: ANA,
  createdAt: new Date('2026-12-06T22:15:00.123Z'),
  records: recordsWith(['ana/k1']),
  attachments: [{ storageKey: 'ana/k1', sha256: 'abc', content: Buffer.from('conteúdo clínico') }],
};

test('grava cifrado, isolado por titular, e lê de volta o mesmo bundle', async () => {
  const bucket = new FakeBucket();
  const store = new S3BundleStore(bucket as unknown as S3Bucket, randomBytes(32));

  await store.save(bundle);

  const keys = [...bucket.objects.keys()];
  assert.ok(keys.every((key) => key.startsWith(`holders/${ANA}/bundles/${bundle.id}/`)));
  for (const content of bucket.objects.values()) {
    assert.ok(!content.toString('latin1').includes('Hemograma'));
    assert.ok(!content.toString('latin1').includes('cl'));
  }
  assert.deepEqual(await store.load(ANA, bundle.id), bundle);
});

test('bundle inexistente devolve null; chave errada não decifra', async () => {
  const bucket = new FakeBucket();
  await new S3BundleStore(bucket as unknown as S3Bucket, randomBytes(32)).save(bundle);
  const other = new S3BundleStore(bucket as unknown as S3Bucket, randomBytes(32));
  assert.equal(await other.load(ANA, '20200101T000000000Z'), null);
  await assert.rejects(other.load(ANA, bundle.id));
});
