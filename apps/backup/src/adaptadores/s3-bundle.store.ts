import { BackupBundleStore } from '../gerenciador/backup-bundle.store';
import { Bundle, HolderRecords, isBundleId, isHolderId } from '../gerenciador/bundle';
import { decrypt, encrypt } from './cipher';
import { S3Bucket } from './s3-client';

interface Manifest {
  id: string;
  holderId: string;
  createdAt: string;
  records: HolderRecords;
  attachments: { storageKey: string; sha256: string; object: string }[];
}

/**
 * Gravação e recuperação dos bundles no bucket separado de backup.
 * Layout, isolado por titular:
 *   holders/<holderId>/bundles/<bundleId>/manifest.enc
 *   holders/<holderId>/bundles/<bundleId>/attachments/<n>.enc
 * Tudo cifrado com AES-256-GCM.
 */
export class S3BundleStore extends BackupBundleStore {
  constructor(
    private readonly bucket: S3Bucket,
    private readonly key: Buffer,
  ) {
    super();
  }

  async save(bundle: Bundle): Promise<void> {
    const base = prefix(bundle.holderId, bundle.id);
    const attachments: Manifest['attachments'] = [];
    for (const [index, attachment] of bundle.attachments.entries()) {
      const object = `${base}/attachments/${index}.enc`;
      await this.bucket.put(object, encrypt(attachment.content, this.key));
      attachments.push({ storageKey: attachment.storageKey, sha256: attachment.sha256, object });
    }
    const manifest: Manifest = {
      id: bundle.id,
      holderId: bundle.holderId,
      createdAt: bundle.createdAt.toISOString(),
      records: bundle.records,
      attachments,
    };
    // O manifesto vai por último: um bundle só existe quando está completo.
    await this.bucket.put(`${base}/manifest.enc`, encrypt(Buffer.from(JSON.stringify(manifest)), this.key));
  }

  async load(holderId: string, bundleId: string): Promise<Bundle | null> {
    const base = prefix(holderId, bundleId);
    const sealed = await this.bucket.get(`${base}/manifest.enc`);
    if (!sealed) return null;
    const manifest = JSON.parse(decrypt(sealed, this.key).toString('utf8')) as Manifest;

    const attachments = [];
    for (const item of manifest.attachments) {
      const content = await this.bucket.get(item.object);
      if (!content) throw new Error(`Objeto ${item.object} ausente no repositório de backup.`);
      attachments.push({ storageKey: item.storageKey, sha256: item.sha256, content: decrypt(content, this.key) });
    }
    return {
      id: manifest.id,
      holderId: manifest.holderId,
      createdAt: new Date(manifest.createdAt),
      records: manifest.records,
      attachments,
    };
  }
}

function prefix(holderId: string, bundleId: string): string {
  if (!isHolderId(holderId) || !isBundleId(bundleId)) {
    throw new Error('Identificador inválido para o repositório de backup.');
  }
  return `holders/${holderId}/bundles/${bundleId}`;
}
