import { Bundle } from './bundle';

/** Porta: grava e recupera bundles de backup associados a um titular. */
export abstract class BackupBundleStore {
  abstract save(bundle: Bundle): Promise<void>;
  abstract load(holderId: string, bundleId: string): Promise<Bundle | null>;
}
