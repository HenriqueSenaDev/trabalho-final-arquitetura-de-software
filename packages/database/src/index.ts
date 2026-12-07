import { PrismaClient } from '@prisma/client';

export * from '@prisma/client';

/** Ponto único de criação do cliente do banco, usado pela API, pelo worker e pelo seed. */
export function createPrismaClient(): PrismaClient {
  return new PrismaClient();
}
