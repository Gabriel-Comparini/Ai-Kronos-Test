import type {
  AvailabilityStatus,
  DayOfWeek,
  GenerationContext,
  ScheduleEntryDTO,
  SlotRef,
} from "../kronos/types";

export const DIAS_SEMANA_PT: Record<number, string> = {
  1: "segunda-feira",
  2: "terca-feira",
  3: "quarta-feira",
  4: "quinta-feira",
  5: "sexta-feira",
  6: "sabado",
};

export function diaSemanaPt(day: number): string {
  return DIAS_SEMANA_PT[day] ?? `dia ${day}`;
}

export function availabilityKey(day: number, lesson: number): string {
  return `${day}-${lesson}`;
}

export function teacherSlotKey(teacherId: string, day: number, lesson: number): string {
  return `${teacherId}|${day}-${lesson}`;
}

export function groupSlotKey(groupId: string, day: number, lesson: number): string {
  return `${groupId}|${day}-${lesson}`;
}

export function slotRefKey(slot: SlotRef): string {
  return `${slot.dayOfWeek}-${slot.lessonNumber}`;
}

/**
 * Status do docente no slot. Ausencia de registro = undefined
 * (tratado como INDISPONIVEL pelas regras da engine).
 */
export function getAvailabilityStatus(
  context: GenerationContext,
  teacherId: string,
  day: number,
  lesson: number,
): AvailabilityStatus | undefined {
  return context.availability[teacherId]?.[availabilityKey(day, lesson)];
}

/** Registro ausente OU status diferente de AVAILABLE => docente nao pode dar aula no slot. */
export function isTeacherAvailable(
  context: GenerationContext,
  teacherId: string,
  day: number,
  lesson: number,
): boolean {
  return getAvailabilityStatus(context, teacherId, day, lesson) === "AVAILABLE";
}

export function isValidDay(day: number): day is DayOfWeek {
  return Number.isInteger(day) && day >= 1 && day <= 6;
}

export function periodMaxLessons(context: GenerationContext, periodId: string): number | undefined {
  return context.periods.find((p) => p.id === periodId)?.lessonsCount;
}

export function entrySlotKey(entry: Pick<ScheduleEntryDTO, "dayOfWeek" | "lessonNumber">): string {
  return `${entry.dayOfWeek}-${entry.lessonNumber}`;
}

export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function dedupe(ids: string[]): string[] {
  return [...new Set(ids)];
}
