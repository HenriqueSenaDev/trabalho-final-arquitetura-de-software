/**
 * ReminderChangedEvent fica em packages/contracts porque a Core API e o
 * worker usam o mesmo tipo. Este arquivo só aponta para lá, no grupo do
 * diagrama onde o evento aparece.
 */
export type {
  ReminderAction,
  ReminderChangedEvent,
  ReminderFrequency,
  ReminderKind,
} from '@personal-health/contracts';
