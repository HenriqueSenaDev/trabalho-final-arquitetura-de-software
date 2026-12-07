/**
 * Contas e dados de demonstração. O cadastro de conta não está nos
 * diagramas, então as contas já existem quando o app abre.
 *
 *   pnpm db:seed
 *
 * As datas são relativas a hoje, para a linha do tempo ter "próximos" e
 * passado em qualquer dia de apresentação. Rodar de novo recria os dados
 * da Ana e do Bruno. Os lembretes entram no banco direto: o worker agenda os
 * avisos deles quando iniciar (reconciliação).
 */
import { randomUUID } from 'node:crypto';
import { createPrismaClient } from '@personal-health/database';
import { hashPassword } from '../src/canal-recuperacao/password-hash';

export const DEMO_HOLDERS = [
  { id: '0b6f6c1e-6b1a-4c43-9a51-6f1f0d7a0001', name: 'Ana Souza', email: 'ana@personalhealth.dev', password: 'senha-da-ana' },
  { id: '0b6f6c1e-6b1a-4c43-9a51-6f1f0d7a0002', name: 'Bruno Lima', email: 'bruno@personalhealth.dev', password: 'senha-do-bruno' },
];

const prisma = createPrismaClient();

function day(offset: number, hour: number, minute = 0): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute);
}

async function seed(): Promise<void> {
  const holderIds = DEMO_HOLDERS.map((holder) => holder.id);
  await prisma.$transaction([
    prisma.scheduledNotification.deleteMany({ where: { holderId: { in: holderIds } } }),
    prisma.reminder.deleteMany({ where: { holderId: { in: holderIds } } }),
    prisma.healthRecord.deleteMany({ where: { holderId: { in: holderIds } } }),
    prisma.treatment.deleteMany({ where: { holderId: { in: holderIds } } }),
    prisma.indicator.deleteMany({ where: { holderId: { in: holderIds } } }),
  ]);

  for (const { password, ...holder } of DEMO_HOLDERS) {
    const passwordHash = await hashPassword(password);
    await prisma.holder.upsert({
      where: { email: holder.email },
      create: { ...holder, passwordHash },
      update: { name: holder.name, passwordHash },
    });
    console.log(`Conta pronta: ${holder.email} / ${password}`);
  }

  const holderId = DEMO_HOLDERS[0].id;
  const createdAt = day(-140, 9);
  const consultation = (occurredAt: Date, specialty: string, extra: Record<string, unknown> = {}) => ({
    id: randomUUID(), holderId, kind: 'CONSULTATION' as const, title: specialty, specialty, occurredAt, createdAt, version: 1, ...extra,
  });
  const exam = (occurredAt: Date, title: string, location: string) => ({
    id: randomUUID(), holderId, kind: 'EXAM' as const, title, occurredAt, createdAt, version: 1, location,
  });

  const cardiology = consultation(day(3, 13), 'Cardiologia', {
    professional: 'Dr. Paulo Mendes', location: 'Hospital do Coração, sala 12', returnAt: day(33, 13),
    notes: 'Levar os últimos exames de sangue.',
  });
  await prisma.healthRecord.createMany({
    data: [
      cardiology,
      consultation(day(19, 9, 30), 'Dermatologia', { professional: 'Dra. Lúcia Prado', location: 'Clínica Derma Centro' }),
      consultation(day(-12, 10), 'Clínico geral', {
        professional: 'Dr. André Costa', location: 'UBS Vila Nova', notes: 'Check-up anual. Pediu hemograma e colesterol.',
      }),
      consultation(day(-47, 15), 'Oftalmologia', { location: 'Instituto de Olhos' }),
      consultation(day(-80, 8, 30), 'Odontologia', { professional: 'Dra. Carla Nunes', location: 'Consultório Sorriso' }),
      exam(day(12, 10, 30), 'Ultrassom de abdome', 'Clínica de Imagem'),
      exam(day(-9, 7, 30), 'Hemograma completo', 'Laboratório Central'),
      exam(day(-72, 7, 30), 'Colesterol total e frações', 'Laboratório Central'),
    ],
  });

  const treatment = {
    id: randomUUID(), holderId, name: 'Amoxicilina 500 mg', dosage: '1 cápsula', intervalMinutes: 8 * 60,
    startsAt: day(-2, 8), endsAt: day(5, 8), version: 1, createdAt,
  };
  await prisma.treatment.create({ data: treatment });

  await prisma.indicator.createMany({
    data: [
      { id: randomUUID(), holderId, type: 'Pressão arterial sistólica', value: 120, unit: 'mmHg', measuredAt: day(-2, 8), createdAt },
      { id: randomUUID(), holderId, type: 'Glicemia em jejum', value: 92, unit: 'mg/dL', measuredAt: day(-17, 7), createdAt },
      { id: randomUUID(), holderId, type: 'Peso', value: 68.4, unit: 'kg', measuredAt: day(-31, 8), createdAt },
    ],
  });

  const now = new Date();
  await prisma.reminder.createMany({
    data: [
      {
        id: randomUUID(), holderId, originId: cardiology.id, kind: 'CONSULTATION', title: 'Cardiologia',
        frequency: 'SINGLE', startsAt: new Date(cardiology.occurredAt.getTime() - 24 * 3600_000),
        status: 'ACTIVE', version: 1, createdAt: now, updatedAt: now,
      },
      {
        id: randomUUID(), holderId, originId: treatment.id, kind: 'TREATMENT', title: treatment.name,
        frequency: 'PERIODIC', startsAt: treatment.startsAt, intervalMinutes: treatment.intervalMinutes,
        endsAt: treatment.endsAt, status: 'ACTIVE', version: 1, createdAt: now, updatedAt: now,
      },
    ],
  });
  console.log('Dados de demonstração da Ana prontos.');
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
