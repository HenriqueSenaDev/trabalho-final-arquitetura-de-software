import { Treatment } from './treatment';

/** Porta: persistência dos tratamentos. */
export abstract class TreatmentRepository {
  abstract save(treatment: Treatment): Promise<void>;
  abstract findByHolderAndId(holderId: string, id: string): Promise<Treatment | null>;
}
