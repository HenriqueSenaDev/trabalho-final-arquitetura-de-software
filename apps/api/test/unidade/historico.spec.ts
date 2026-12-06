import { CreateHealthRecordUseCase } from '../../src/historico/create-health-record.use-case';
import { DeleteHealthRecordUseCase } from '../../src/historico/delete-health-record.use-case';
import { FinalizeExamUseCase } from '../../src/historico/finalize-exam.use-case';
import { GetHealthRecordUseCase } from '../../src/historico/get-health-record.use-case';
import { OpenAttachmentUseCase } from '../../src/historico/open-attachment.use-case';
import { SaveTreatmentUseCase } from '../../src/historico/save-treatment.use-case';
import { UpdateHealthRecordUseCase } from '../../src/historico/update-health-record.use-case';
import { DomainError, NotFoundError } from '../../src/infra/errors';
import {
  ANA,
  BRUNO,
  FakeStorage,
  InMemoryHealthRecords,
  InMemoryTreatments,
  inDays,
  NOW,
  reminderModule,
} from './em-memoria';

function setup() {
  const records = new InMemoryHealthRecords();
  const storage = new FakeStorage();
  const lembretes = reminderModule();
  return {
    records,
    storage,
    ...lembretes,
    create: new CreateHealthRecordUseCase(records, lembretes.schedule),
    get: new GetHealthRecordUseCase(records),
    update: new UpdateHealthRecordUseCase(records, lembretes.schedule, lembretes.reschedule, lembretes.cancel, lembretes.list),
    remove: new DeleteHealthRecordUseCase(records, storage, lembretes.cancel),
    finalize: new FinalizeExamUseCase(storage, records),
    open: new OpenAttachmentUseCase(records, storage),
  };
}

describe('Histórico: consultas e avisos', () => {
  it('registrar consulta com aviso agenda um lembrete único e avisa o worker', async () => {
    const s = setup();
    const occurredAt = inDays(3);
    const { record, reminder } = await s.create.execute(
      { holderId: ANA, specialty: ' Cardiologia ', occurredAt, reminder: { minutesBefore: 1440 } },
      NOW,
    );
    expect(record.title).toBe('Cardiologia');
    expect(record.createdAt).toEqual(NOW);
    expect(reminder).toMatchObject({ originId: record.id, frequency: 'SINGLE', version: 1, startsAt: inDays(2) });
    expect(s.worker.summary).toEqual(['SCHEDULED v1']);
  });

  it('recusa aviso que cairia no passado sem gravar a consulta', async () => {
    const s = setup();
    const occurredAt = new Date(NOW.getTime() + 30 * 60_000);
    await expect(
      s.create.execute({ holderId: ANA, specialty: 'Cardiologia', occurredAt, reminder: { minutesBefore: 60 } }, NOW),
    ).rejects.toThrow('Com essa antecedência o aviso ficaria no passado.');
    expect(s.records.items.size).toBe(0);
  });

  it('recusa retorno antes da consulta', async () => {
    const s = setup();
    await expect(
      s.create.execute({ holderId: ANA, specialty: 'Cardiologia', occurredAt: inDays(3), returnAt: inDays(2) }, NOW),
    ).rejects.toThrow(DomainError);
  });

  it('remarcar mantém a antecedência numa versão nova; null cancela; objeto reagenda', async () => {
    const s = setup();
    const { record } = await s.create.execute(
      { holderId: ANA, specialty: 'Cardiologia', occurredAt: inDays(3), reminder: { minutesBefore: 60 } },
      NOW,
    );

    const moved = await s.update.execute({ holderId: ANA, id: record.id, occurredAt: inDays(5) }, NOW);
    expect(moved.record.version).toBe(2);
    expect(moved.reminder?.startsAt).toEqual(new Date(inDays(5).getTime() - 60 * 60_000));

    const cancelled = await s.update.execute({ holderId: ANA, id: record.id, reminder: null }, NOW);
    expect(cancelled.reminder?.status).toBe('CANCELLED');

    const again = await s.update.execute({ holderId: ANA, id: record.id, reminder: { minutesBefore: 120 } }, NOW);
    expect(again.reminder?.status).toBe('ACTIVE');
    expect(s.worker.summary).toEqual(['SCHEDULED v1', 'RESCHEDULED v2', 'CANCELLED v3', 'SCHEDULED v4']);
  });

  it('outro titular recebe a mesma resposta de um registro inexistente', async () => {
    const s = setup();
    const { record } = await s.create.execute({ holderId: ANA, specialty: 'Cardiologia', occurredAt: inDays(3) }, NOW);
    await expect(s.get.execute({ holderId: BRUNO, id: record.id })).rejects.toThrow(NotFoundError);
    await expect(s.update.execute({ holderId: BRUNO, id: record.id, notes: 'x' }, NOW)).rejects.toThrow(NotFoundError);
    await expect(s.remove.execute({ holderId: BRUNO, id: record.id }, NOW)).rejects.toThrow(NotFoundError);
  });

  it('excluir leva os anexos e cancela o aviso', async () => {
    const s = setup();
    const key = `holders/${ANA}/uploads/1-laudo.pdf`;
    s.storage.objects.set(key, { key, sizeBytes: 2048, mimeType: 'application/pdf' });
    const exam = await s.finalize.execute(
      { holderId: ANA, exam: { title: 'Hemograma', occurredAt: inDays(-1) }, keys: [{ key, fileName: 'laudo.pdf' }] },
      NOW,
    );
    expect(exam.attachments).toHaveLength(1);
    await s.remove.execute({ holderId: ANA, id: exam.id }, NOW);
    expect(s.storage.removed).toEqual([key]);
    expect(s.records.items.size).toBe(0);
  });
});

describe('Histórico: exames e anexos', () => {
  it('confere posse e conteúdo do arquivo antes de anexar', async () => {
    const s = setup();
    const foreign = `holders/${BRUNO}/uploads/1-a.pdf`;
    s.storage.objects.set(foreign, { key: foreign, sizeBytes: 10, mimeType: 'application/pdf' });
    await expect(
      s.finalize.execute({ holderId: ANA, exam: { title: 'X', occurredAt: NOW }, keys: [{ key: foreign, fileName: 'a.pdf' }] }, NOW),
    ).rejects.toThrow('Anexo não encontrado.');

    const disguised = `holders/${ANA}/uploads/2-foto.pdf`;
    s.storage.objects.set(disguised, { key: disguised, sizeBytes: 10, mimeType: null });
    await expect(
      s.finalize.execute({ holderId: ANA, exam: { title: 'X', occurredAt: NOW }, keys: [{ key: disguised, fileName: 'foto.pdf' }] }, NOW),
    ).rejects.toThrow('não é PDF, JPEG ou PNG');
  });

  it('abre o anexo só para o titular', async () => {
    const s = setup();
    const key = `holders/${ANA}/uploads/3-raio-x.png`;
    s.storage.objects.set(key, { key, sizeBytes: 10, mimeType: 'image/png' });
    const exam = await s.finalize.execute(
      { holderId: ANA, exam: { title: 'Raio-x', occurredAt: NOW }, keys: [{ key, fileName: 'raio-x.png' }] },
      NOW,
    );
    const attachmentId = exam.attachments[0].id;
    await expect(s.open.execute({ holderId: ANA, attachmentId })).resolves.toMatchObject({ url: `https://storage.test/${key}` });
    await expect(s.open.execute({ holderId: BRUNO, attachmentId })).rejects.toThrow(NotFoundError);
  });
});

describe('Histórico: tratamentos', () => {
  it('salvar pede lembrete periódico; encerrar cancela', async () => {
    const lembretes = reminderModule();
    const save = new SaveTreatmentUseCase(new InMemoryTreatments(), lembretes.schedule, lembretes.cancel);
    const created = await save.execute(
      { holderId: ANA, name: 'Amoxicilina', intervalMinutes: 480, startsAt: inDays(-1), endsAt: inDays(5) },
      NOW,
    );
    expect(created.reminder).toMatchObject({ frequency: 'PERIODIC', intervalMinutes: 480, kind: 'TREATMENT' });

    const revised = await save.execute(
      { holderId: ANA, id: created.treatment.id, name: 'Amoxicilina', intervalMinutes: 720, startsAt: inDays(-1), endsAt: inDays(5) },
      NOW,
    );
    expect(revised.treatment.version).toBe(2);
    expect(revised.reminder).toMatchObject({ intervalMinutes: 720, version: 2 });

    const closed = await save.execute({ holderId: ANA, id: created.treatment.id, closeAt: NOW }, NOW);
    expect(closed.reminder?.status).toBe('CANCELLED');
    expect(lembretes.worker.summary).toEqual(['SCHEDULED v1', 'SCHEDULED v2', 'CANCELLED v3']);
  });

  it('valida a frequência de doses', async () => {
    const lembretes = reminderModule();
    const save = new SaveTreatmentUseCase(new InMemoryTreatments(), lembretes.schedule, lembretes.cancel);
    await expect(
      save.execute({ holderId: ANA, name: 'X', intervalMinutes: 5, startsAt: NOW }, NOW),
    ).rejects.toThrow('15 minutos a 7 dias');
  });
});
