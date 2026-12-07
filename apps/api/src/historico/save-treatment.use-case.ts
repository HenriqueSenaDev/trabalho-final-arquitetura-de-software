import { NotFoundError } from '../infra/errors';
import { CancelReminderUseCase } from '../lembretes/cancel-reminder.use-case';
import { ReminderProps } from '../lembretes/reminder';
import { ScheduleReminderUseCase } from '../lembretes/schedule-reminder.use-case';
import { Treatment, TreatmentCommand, TreatmentProps } from './treatment';
import { TreatmentRepository } from './treatment.repository';

export type SaveTreatmentInput =
  | ({ holderId: string; id?: string } & TreatmentCommand)
  | { holderId: string; id: string; closeAt: Date };

/**
 * Cria ou altera um tratamento (ou o encerra) e pede a Lembretes a revisão
 * dos avisos de dose: periódicos do início ao término, ou cancelados quando
 * não restam doses.
 */
export class SaveTreatmentUseCase {
  constructor(
    private readonly treatments: TreatmentRepository,
    private readonly scheduleReminder: ScheduleReminderUseCase,
    private readonly cancelReminder: CancelReminderUseCase,
  ) {}

  async execute(
    input: SaveTreatmentInput,
    now = new Date(),
  ): Promise<{ treatment: TreatmentProps; reminder: ReminderProps | null }> {
    const treatment = await this.load(input, now);
    await this.treatments.save(treatment);

    const props = treatment.toProps();
    const origin = { holderId: input.holderId, originId: props.id };
    const reminder = treatment.hasDosesAfter(now)
      ? await this.scheduleReminder.execute(
          {
            ...origin,
            kind: 'TREATMENT',
            title: props.name,
            frequency: 'PERIODIC',
            startsAt: props.startsAt,
            intervalMinutes: props.intervalMinutes,
            endsAt: props.endsAt,
          },
          now,
        )
      : await this.cancelReminder.execute(origin, now);
    return { treatment: props, reminder };
  }

  private async load(input: SaveTreatmentInput, now: Date): Promise<Treatment> {
    if (!input.id) {
      return Treatment.create(input.holderId, input as TreatmentCommand, now);
    }
    const treatment = await this.treatments.findByHolderAndId(input.holderId, input.id);
    if (!treatment) throw new NotFoundError('Tratamento');
    if ('closeAt' in input) treatment.close(input.closeAt);
    else treatment.revise(input);
    return treatment;
  }
}
