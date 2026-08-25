import type {
  AvailabilityStatus,
  ConflictItem,
  ConflictKind,
  DayOfWeek,
  GenerateResult,
  GenerationContext,
  ScheduleEntryDTO,
  SlotRef,
} from "@/lib/kronos/types";

export const DAY_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6];

export const DAY_LABEL: Record<DayOfWeek, string> = {
  1: "Segunda-feira",
  2: "Terça-feira",
  3: "Quarta-feira",
  4: "Quinta-feira",
  5: "Sexta-feira",
  6: "Sábado",
};

export const DAY_SHORT: Record<DayOfWeek, string> = {
  1: "Seg",
  2: "Ter",
  3: "Qua",
  4: "Qui",
  5: "Sex",
  6: "Sáb",
};

export const KIND_TITLE: Record<ConflictKind, string> = {
  TEACHER_DOUBLE_BOOKED: "Docente em dois lugares ao mesmo tempo",
  GROUP_DOUBLE_BOOKED: "Turma com duas aulas no mesmo horário",
  TEACHER_UNAVAILABLE: "Docente fora da disponibilidade",
  SUBJECT_INCOMPLETE: "Disciplina sem alocação completa",
  LOAD_MISMATCH: "Carga horária inconsistente",
  PERIOD_VIOLATION: "Posição inválida para o período",
};

export const KIND_CAUSE: Record<ConflictKind, string> = {
  TEACHER_DOUBLE_BOOKED:
    "O docente já possui outra aula alocada neste mesmo dia e horário.",
  GROUP_DOUBLE_BOOKED:
    "A turma já possui uma aula alocada neste mesmo dia e horário.",
  TEACHER_UNAVAILABLE:
    "A grade de disponibilidade do docente não permite aula neste horário.",
  SUBJECT_INCOMPLETE:
    "A disciplina não cumpriu a carga horária semanal prevista no cadastro.",
  LOAD_MISMATCH:
    "A soma das alocações não corresponde à carga semanal cadastrada.",
  PERIOD_VIOLATION:
    "A posição informada está fora da quantidade de aulas configurada para o período.",
};

function slotKey(day: DayOfWeek, lessonNumber: number): string {
  return `${day}-${lessonNumber}`;
}

export function availabilityStatus(
  ctx: GenerationContext,
  teacherId: string,
  day: DayOfWeek,
  lessonNumber: number,
): AvailabilityStatus {
  return ctx.availability[teacherId]?.[slotKey(day, lessonNumber)] ?? "UNAVAILABLE";
}

export function assignedPeriodIndex(groupIndex: number, periodCount: number): number {
  if (periodCount <= 0) return 0;
  return groupIndex % periodCount;
}

function subjectOf(ctx: GenerationContext, id: string) {
  return ctx.subjects.find((s) => s.id === id);
}

function teacherName(ctx: GenerationContext, id: string): string {
  return ctx.teachers.find((t) => t.id === id)?.name ?? "Docente removido";
}

function groupName(ctx: GenerationContext, id: string): string {
  return ctx.classGroups.find((g) => g.id === id)?.name ?? "Turma removida";
}

export function resolveEntityNames(
  ctx: GenerationContext,
  ids: string[],
): string[] {
  return ids.map((id) => {
    const teacher = ctx.teachers.find((t) => t.id === id);
    if (teacher) return teacher.name;
    const group = ctx.classGroups.find((g) => g.id === id);
    if (group) return group.name;
    const subject = ctx.subjects.find((s) => s.id === id);
    if (subject) return subject.name;
    return id;
  });
}

function slotLabel(slot: SlotRef): string {
  return `${DAY_LABEL[slot.dayOfWeek]}, ${slot.lessonNumber}ª aula`;
}

export function validateSchedule(
  ctx: GenerationContext,
  entries: ScheduleEntryDTO[],
): ConflictItem[] {
  const conflicts: ConflictItem[] = [];

  const byTeacherSlot = new Map<string, ScheduleEntryDTO>();
  const byGroupSlot = new Map<string, ScheduleEntryDTO>();

  for (const entry of entries) {
    const key = `${entry.dayOfWeek}-${entry.lessonNumber}`;

    const teacherKey = `${entry.teacherId}|${key}`;
    const teacherOther = byTeacherSlot.get(teacherKey);
    if (teacherOther) {
      conflicts.push({
        kind: "TEACHER_DOUBLE_BOOKED",
        message: `${entry.teacherName} está alocado em duas aulas simultâneas (${teacherOther.subjectName} e ${entry.subjectName}) em ${slotLabel(entry)}.`,
        entityIds: [entry.teacherId, teacherOther.subjectId, entry.subjectId],
        slot: { dayOfWeek: entry.dayOfWeek, lessonNumber: entry.lessonNumber },
        suggestion:
          "Mantenha uma das aulas neste horário e realoque a outra para um slot livre.",
      });
    } else {
      byTeacherSlot.set(teacherKey, entry);
    }

    const groupKey = `${entry.classGroupId}|${key}`;
    const groupOther = byGroupSlot.get(groupKey);
    if (groupOther) {
      conflicts.push({
        kind: "GROUP_DOUBLE_BOOKED",
        message: `A turma ${groupName(ctx, entry.classGroupId)} recebe ${groupOther.subjectName} e ${entry.subjectName} ao mesmo tempo em ${slotLabel(entry)}.`,
        entityIds: [entry.classGroupId, groupOther.subjectId, entry.subjectId],
        slot: { dayOfWeek: entry.dayOfWeek, lessonNumber: entry.lessonNumber },
        suggestion:
          "Deixe apenas uma disciplina por horário e mova a outra para um slot vazio da semana.",
      });
    } else {
      byGroupSlot.set(groupKey, entry);
    }

    const status = availabilityStatus(
      ctx,
      entry.teacherId,
      entry.dayOfWeek,
      entry.lessonNumber,
    );
    if (status !== "AVAILABLE") {
      const reason =
        status === "BUSY"
          ? "já possui outro compromisso"
          : status === "RESTRICTED"
            ? "possui restrição registrada"
            : "não está disponível";
      conflicts.push({
        kind: "TEACHER_UNAVAILABLE",
        message: `${entry.teacherName} ${reason} em ${slotLabel(entry)} (aula de ${entry.subjectName}).`,
        entityIds: [entry.teacherId, entry.subjectId],
        slot: { dayOfWeek: entry.dayOfWeek, lessonNumber: entry.lessonNumber },
        suggestion:
          "Mova a aula para dentro da disponibilidade do docente ou atualize a grade dele.",
      });
    }

    const period = ctx.periods.find((p) => p.id === entry.periodId);
    const maxLesson = period?.lessonsCount ?? 0;
    if (!period || entry.lessonNumber < 1 || entry.lessonNumber > maxLesson) {
      conflicts.push({
        kind: "PERIOD_VIOLATION",
        message: `${entry.subjectName} na turma ${groupName(ctx, entry.classGroupId)} está na ${entry.lessonNumber}ª aula, fora das ${maxLesson} aulas do período.`,
        entityIds: [entry.subjectId, entry.classGroupId],
        slot: { dayOfWeek: entry.dayOfWeek, lessonNumber: entry.lessonNumber },
        suggestion: "Ajuste os períodos ou reposicione a aula.",
      });
    }
  }

  const loadByPair = new Map<string, number>();
  for (const entry of entries) {
    const pairKey = `${entry.classGroupId}|${entry.subjectId}`;
    loadByPair.set(pairKey, (loadByPair.get(pairKey) ?? 0) + 1);
  }
  for (const [pairKey, count] of loadByPair) {
    const [classGroupId, subjectId] = pairKey.split("|");
    const subject = subjectOf(ctx, subjectId ?? "");
    if (!subject) continue;
    if (count < subject.weeklyLessons) {
      conflicts.push({
        kind: "SUBJECT_INCOMPLETE",
        message: `${subject.name} na turma ${groupName(ctx, classGroupId ?? "")} tem ${count} de ${subject.weeklyLessons} aulas semanais alocadas.`,
        entityIds: [subject.id, classGroupId ?? ""],
        suggestion: "Gere novamente ou adicione as aulas que faltam manualmente.",
      });
    } else if (count > subject.weeklyLessons) {
      conflicts.push({
        kind: "LOAD_MISMATCH",
        message: `${subject.name} na turma ${groupName(ctx, classGroupId ?? "")} tem ${count} aulas, acima da carga semanal de ${subject.weeklyLessons}.`,
        entityIds: [subject.id, classGroupId ?? ""],
        suggestion: "Remova o excesso de alocações desta disciplina.",
      });
    }
  }

  return conflicts;
}

export function validateMove(
  ctx: GenerationContext,
  entries: ScheduleEntryDTO[],
  entryId: string,
  target: SlotRef,
): { ok: boolean; conflicts: ConflictItem[] } {
  const entry = entries.find((e) => e.id === entryId);
  if (!entry) {
    return {
      ok: false,
      conflicts: [
        {
          kind: "PERIOD_VIOLATION",
          message: "Esta alocação não existe mais na grade atual.",
          entityIds: [],
        },
      ],
    };
  }

  const conflicts: ConflictItem[] = [];
  const others = entries.filter((e) => e.id !== entryId);

  const period = ctx.periods.find((p) => p.id === entry.periodId);
  const maxLesson = period?.lessonsCount ?? 0;
  if (target.lessonNumber < 1 || target.lessonNumber > maxLesson) {
    conflicts.push({
      kind: "PERIOD_VIOLATION",
      message: `O período tem apenas ${maxLesson} aulas; a posição ${slotLabel(target)} não existe.`,
      entityIds: [entry.subjectId],
      suggestion: `Escolha uma posição entre a 1ª e a ${maxLesson}ª aula.`,
    });
  }

  const groupOccupant = others.find(
    (e) =>
      e.classGroupId === entry.classGroupId &&
      e.dayOfWeek === target.dayOfWeek &&
      e.lessonNumber === target.lessonNumber,
  );
  if (groupOccupant) {
    conflicts.push({
      kind: "GROUP_DOUBLE_BOOKED",
      message: `A turma ${groupName(ctx, entry.classGroupId)} já tem ${groupOccupant.subjectName} em ${slotLabel(target)}.`,
      entityIds: [entry.classGroupId, groupOccupant.subjectId, entry.subjectId],
      slot: target,
      suggestion: "Movimente a aula apenas para células vazias da grade da turma.",
    });
  }

  const teacherOccupant = others.find(
    (e) =>
      e.teacherId === entry.teacherId &&
      e.dayOfWeek === target.dayOfWeek &&
      e.lessonNumber === target.lessonNumber,
  );
  if (teacherOccupant) {
    conflicts.push({
      kind: "TEACHER_DOUBLE_BOOKED",
      message: `${entry.teacherName} já leciona ${teacherOccupant.subjectName} para a turma ${groupName(ctx, teacherOccupant.classGroupId)} em ${slotLabel(target)}.`,
      entityIds: [entry.teacherId, teacherOccupant.subjectId, entry.subjectId],
      slot: target,
      suggestion: `Escolha um horário em que ${entry.teacherName} esteja livre.`,
    });
  }

  if (!teacherOccupant) {
    const status = availabilityStatus(
      ctx,
      entry.teacherId,
      target.dayOfWeek,
      target.lessonNumber,
    );
    if (status !== "AVAILABLE") {
      const reason =
        status === "BUSY"
          ? "já possui outro compromisso"
          : status === "RESTRICTED"
            ? "possui restrição registrada"
            : "não está disponível";
      conflicts.push({
        kind: "TEACHER_UNAVAILABLE",
        message: `${entry.teacherName} ${reason} em ${slotLabel(target)}, conforme a grade de disponibilidade.`,
        entityIds: [entry.teacherId, entry.subjectId],
        slot: target,
        suggestion:
          "Consulte a disponibilidade do docente ou atualize a grade antes de mover.",
      });
    }
  }

  return { ok: conflicts.length === 0, conflicts };
}

function findFreeSlot(
  ctx: GenerationContext,
  entries: ScheduleEntryDTO[],
  entry: ScheduleEntryDTO,
): SlotRef | null {
  const period = ctx.periods.find((p) => p.id === entry.periodId);
  const maxLesson = Math.max(1, period?.lessonsCount ?? 6);
  for (const day of DAY_ORDER) {
    for (let lesson = 1; lesson <= maxLesson; lesson += 1) {
      if (
        day === entry.dayOfWeek &&
        lesson === entry.lessonNumber
      ) {
        continue;
      }
      const blocked = entries.some(
        (e) =>
          e.id !== entry.id &&
          ((e.classGroupId === entry.classGroupId &&
            e.dayOfWeek === day &&
            e.lessonNumber === lesson) ||
            (e.teacherId === entry.teacherId &&
              e.dayOfWeek === day &&
              e.lessonNumber === lesson)),
      );
      if (blocked) continue;
      if (
        availabilityStatus(ctx, entry.teacherId, day, lesson) === "AVAILABLE"
      ) {
        return { dayOfWeek: day, lessonNumber: lesson };
      }
    }
  }
  return null;
}

interface Unit {
  groupId: string;
  courseId: string;
  periodId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
}

export function generateSchedule(ctx: GenerationContext): GenerateResult {
  const sortedGroups = [...ctx.classGroups].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR"),
  );

  const units: Unit[] = [];
  sortedGroups.forEach((group, groupIndex) => {
    const period =
      ctx.periods[
        assignedPeriodIndex(groupIndex, ctx.periods.length)
      ];
    if (!period) return;
    const courseSubjects = ctx.subjects
      .filter((s) => s.courseId === group.courseId && s.teacherId)
      .sort(
        (a, b) =>
          b.weeklyLessons - a.weeklyLessons ||
          a.code.localeCompare(b.code, "pt-BR"),
      );
    for (const subject of courseSubjects) {
      for (let i = 0; i < subject.weeklyLessons; i += 1) {
        units.push({
          groupId: group.id,
          courseId: group.courseId,
          periodId: period.id,
          subjectId: subject.id,
          subjectName: subject.name,
          teacherId: subject.teacherId as string,
        });
      }
    }
  });

  const teacherDemand = new Map<string, number>();
  for (const unit of units) {
    teacherDemand.set(
      unit.teacherId,
      (teacherDemand.get(unit.teacherId) ?? 0) + 1,
    );
  }

  units.sort(
    (a, b) =>
      (teacherDemand.get(b.teacherId) ?? 0) - (teacherDemand.get(a.teacherId) ?? 0) ||
      b.subjectName.localeCompare(a.subjectName, "pt-BR") ||
      a.groupId.localeCompare(b.groupId),
  );

  const entries: ScheduleEntryDTO[] = [];
  const occupiedGroups = new Set<string>();
  const occupiedTeachers = new Set<string>();
  const subjectDayCount = new Map<string, number>();
  let serial = 0;

  for (const unit of units) {
    const groupIndex = sortedGroups.findIndex((g) => g.id === unit.groupId);
    const period =
      ctx.periods[assignedPeriodIndex(groupIndex, ctx.periods.length)];
    const maxLesson = Math.max(1, period?.lessonsCount ?? 6);
    const subject = subjectOf(ctx, unit.subjectId);
    const rotation =
      (subject?.code ?? "").split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
      DAY_ORDER.length;

    let best: { day: DayOfWeek; lesson: number; score: number } | null = null;

    for (let offset = 0; offset < DAY_ORDER.length; offset += 1) {
      const day = DAY_ORDER[(rotation + offset) % DAY_ORDER.length] as DayOfWeek;
      for (let lesson = 1; lesson <= maxLesson; lesson += 1) {
        const groupKey = `${unit.groupId}|${day}-${lesson}`;
        const teacherKey = `${unit.teacherId}|${day}-${lesson}`;
        if (occupiedGroups.has(groupKey) || occupiedTeachers.has(teacherKey)) {
          continue;
        }
        if (availabilityStatus(ctx, unit.teacherId, day, lesson) !== "AVAILABLE") {
          continue;
        }
        const repeatPenalty =
          subjectDayCount.get(`${unit.groupId}|${unit.subjectId}|${day}`) ?? 0;
        const score = repeatPenalty * 100 + lesson;
        if (!best || score < best.score) {
          best = { day, lesson, score };
        }
      }
    }

    if (!best) {
      continue;
    }

    occupiedGroups.add(`${unit.groupId}|${best.day}-${best.lesson}`);
    occupiedTeachers.add(`${unit.teacherId}|${best.day}-${best.lesson}`);
    subjectDayCount.set(
      `${unit.groupId}|${unit.subjectId}|${best.day}`,
      (subjectDayCount.get(`${unit.groupId}|${unit.subjectId}|${best.day}`) ?? 0) + 1,
    );
    serial += 1;
    const teacher = ctx.teachers.find((t) => t.id === unit.teacherId);
    entries.push({
      id: `gen-${serial}`,
      scheduleId: undefined,
      courseId: unit.courseId,
      classGroupId: unit.groupId,
      periodId: unit.periodId,
      subjectId: unit.subjectId,
      subjectName: unit.subjectName,
      teacherId: unit.teacherId,
      teacherName: teacher?.name ?? "Docente",
      dayOfWeek: best.day,
      lessonNumber: best.lesson,
    });
  }

  const required = units.length;
  const conflicts: ConflictItem[] = [];

  for (const unit of units) {
    const placedCount = entries.filter(
      (e) => e.classGroupId === unit.groupId && e.subjectId === unit.subjectId,
    ).length;
    const subject = subjectOf(ctx, unit.subjectId);
    if (subject && placedCount < subject.weeklyLessons) {
      const alreadyReported = conflicts.some(
        (c) =>
          c.kind === "SUBJECT_INCOMPLETE" &&
          c.entityIds.includes(unit.subjectId) &&
          c.entityIds.includes(unit.groupId),
      );
      if (!alreadyReported) {
        conflicts.push({
          kind: "SUBJECT_INCOMPLETE",
          message: `${unit.subjectName} ficou com ${placedCount} de ${subject.weeklyLessons} aulas na turma ${groupName(ctx, unit.groupId)}: a combinação de disponibilidade não abriu espaço suficiente.`,
          entityIds: [unit.subjectId, unit.groupId, unit.teacherId],
          suggestion: `Amplie a disponibilidade de ${teacherName(ctx, unit.teacherId)} ou reduza a carga da disciplina.`,
        });
      }
    }
  }

  conflicts.push(...validateSchedule(ctx, entries));

  return {
    ok: entries.length === required && conflicts.length === 0,
    entries,
    conflicts,
    stats: {
      placed: entries.length,
      required,
      teachersUsed: new Set(entries.map((e) => e.teacherId)).size,
    },
  };
}
