import { Global, Module, OnApplicationShutdown } from '@nestjs/common';
import { createPrismaClient, PrismaClient } from '@personal-health/database';

/** Conexão com o Banco relacional, compartilhada pelos adaptadores Prisma. */
@Global()
@Module({
  providers: [{ provide: PrismaClient, useFactory: createPrismaClient }],
  exports: [PrismaClient],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(private readonly prisma: PrismaClient) {}

  async onApplicationShutdown(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
