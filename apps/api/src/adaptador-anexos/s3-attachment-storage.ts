import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AttachmentStorage, SignedUrl, VerifiedObject } from '../historico/attachment-storage';

export interface S3Settings {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  urlTtlSeconds: number;
}

/** Assinaturas dos tipos aceitos: o tipo do anexo vem dos primeiros bytes do arquivo. */
const SIGNATURES: { mimeType: string; bytes: number[] }[] = [
  { mimeType: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
  { mimeType: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mimeType: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
];

/**
 * Adaptador de objetos (API compatível com S3; MinIO em desenvolvimento).
 * O bucket é privado: leitura e envio só por URL temporária.
 */
export class S3AttachmentStorage extends AttachmentStorage {
  private readonly client: S3Client;

  constructor(private readonly settings: S3Settings) {
    super();
    this.client = new S3Client({
      endpoint: settings.endpoint || undefined,
      region: settings.region,
      forcePathStyle: true,
      credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
    });
  }

  createUploadUrl(key: string, mimeType: string): Promise<SignedUrl> {
    return this.sign(new PutObjectCommand({ Bucket: this.settings.bucket, Key: key, ContentType: mimeType }));
  }

  createDownloadUrl(key: string): Promise<SignedUrl> {
    return this.sign(new GetObjectCommand({ Bucket: this.settings.bucket, Key: key }));
  }

  async inspect(key: string): Promise<VerifiedObject | null> {
    try {
      const head = await this.client.send(new HeadObjectCommand({ Bucket: this.settings.bucket, Key: key }));
      const start = await this.client.send(
        new GetObjectCommand({ Bucket: this.settings.bucket, Key: key, Range: 'bytes=0-7' }),
      );
      const bytes = Array.from(await start.Body!.transformToByteArray());
      const match = SIGNATURES.find((signature) => signature.bytes.every((byte, index) => bytes[index] === byte));
      return { key, sizeBytes: head.ContentLength ?? 0, mimeType: match?.mimeType ?? null };
    } catch (error) {
      if ((error as { name?: string }).name === 'NotFound' || (error as { name?: string }).name === 'NoSuchKey') {
        return null;
      }
      throw error;
    }
  }

  async remove(keys: string[]): Promise<void> {
    await this.client.send(
      new DeleteObjectsCommand({
        Bucket: this.settings.bucket,
        Delete: { Objects: keys.map((Key) => ({ Key })) },
      }),
    );
  }

  private async sign(command: PutObjectCommand | GetObjectCommand): Promise<SignedUrl> {
    const ttl = this.settings.urlTtlSeconds;
    const url = await getSignedUrl(this.client, command, { expiresIn: ttl });
    return { url, expiresAt: new Date(Date.now() + ttl * 1000) };
  }
}
