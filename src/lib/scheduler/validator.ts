import type {
  AvailabilityStatus,
  ConflictItem,
  ConflictKind,
  GenerationContext,
  ScheduleEntryDTO,
  SlotRef,
} from "../kronos/types";
import {
  compareStrings,
  dedupe,
  diaSemanaPt,
  getAvailabilityStatus,
  groupSlotKey,
  isValidDay,
  periodMaxLessons,
  slotRefKey,
  teacherSlotKey,
} from "./internal";

const KIND_ORDER: Record<ConflictKind, number> = {
  TEACHER_DOUBLE_BOOKED: 0,
  GROUP_DOUBLE_BOOKED: 1,
  TEACHER_UNAVAILABLE: 2,
  PERIOD_VIOLATION: 3,
  SUBJECT_INCOMPLETE: 4,
  LOAD_MISMATCH: 5,
};

function conflictKey(item: ConflictItem): string {
  const slot = item.slot ? slotRefKey(item.slot) : "-";
  return `${item.kind}|${slot}|${item.entityIds.join(",")}|${item.message}`;
}

function sortConflicts(items: ConflictItem[]): ConflictItem[] {
  return items.sort((a, b) => {
    const byKind = KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    if (byKind !== 0) return byKind;
    const slotA = a.slot ? slotRefKey(a.slot) : "";
    const slotB = b.slot ? slotRefKey(b.slot) : "";
    if (slotA !== slotB) return compareStrings(slotA, slotB);
    return compareStrings(a.message, b.message);
  });
}

function collectCollisionBuckets(
  entries: ScheduleEntryDTO[],
  keyOf: (entry: ScheduleEntryDTO) => string | null,
): Map<string, ScheduleEntryDTO[]> {
  const buckets = new Map<string, ScheduleEntryDTO[]>();
  for (const entry of entries) {
    const key = keyOf(entry);
    if (!key) continue;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(entry);
    else buckets.set(key, [entry]);
  }
  return buckets;
}

function splitOnce(value: string, separator: string): [string, string] {
  const index = value.indexOf(separator);
  if (index === -1) return [value, ""];
  return [value.slice(0, index), value.slice(index + separator.length)];
}

/**
 * Valida uma grade completa contra todas as restricoes hard da spec:
 * - professor nao duplicado no mesmo slot (TEACHER_DOUBLE_BOOKED);
 * - turma nao duplicada no mesmo slot (GROUP_DOUBLE_BOOKED);
 * - docente somente em slots AVAILABLE, sem registro = INDISPONIVEL (TEACHER_UNAVAILABLE);
 * - carga semanal por disciplina/turma cumprida (SUBJECT_INCOMPLETE / LOAD_MISMATCH);
 * - periodos/aulas configurados respeitados (PERIOD_VIOLATION);
 * - vinculo disciplina <-> turma <-> docente (SUBJECT_INCOMPLETE).
 */
export function validateSchedule(
  entries: ScheduleEntryDTO[],
  context: GenerationContext,
): ConflictItem[] {
  const subjectById = new Map(context.subjects.map((s) => [s.id, s]));
  const groupById = new Map(context.classGroups.map((g) => [g.id, g]));
  const teacherById = new Map(context.teachers.map((t) => [t.id, t]));

  const groupNameOf = (id: string): string => groupById.get(id)?.name ?? id;
  const teacherNameOf = (id: string): string => teacherById.get(id)?.name ?? id;

  const found = new Map<string, ConflictItem>();
  const push = (item: ConflictItem) => {
    const key = conflictKey(item);
    if (!found.has(key)) found.set(key, item);
  };

  for (const entry of entries) {
    const baseEntities = dedupe([entry.subjectId, entry.classGroupId]);
    const slotOf = (): SlotRef => ({
      dayOfWeek: entry.dayOfWeek,
      lessonNumber: entry.lessonNumber,
    });

    // --- periodos/aulas configuradas ---
    const maxLessons = periodMaxLessons(context, entry.periodId);
    if (maxLessons === undefined) {
      push({
        kind: "PERIOD_VIOLATION",
        message: `A entrada de "${entry.subjectName}" referencia o periodo "${entry.periodId}", que nao existe no cadastro.`,
        entityIds: baseEntities,
        slot: slotOf(),
        suggestion: "Selecione um periodo cadastrado ou crie o periodo antes de montar a grade.",
      });
    } else if (
      !Number.isInteger(entry.lessonNumber) ||
      entry.lessonNumber < 1 ||
      entry.lessonNumber > maxLessons
    ) {
      push({
        kind: "PERIOD_VIOLATION",
        message: `A aula ${entry.lessonNumber} de "${entry.subjectName}" esta fora do intervalo 1 a ${maxLessons} configurado para o periodo.`,
        entityIds: baseEntities,
        slot: slotOf(),
        suggestion: `Mova a aula para uma posicao entre 1 e ${maxLessons}.`,
      });
    }
    if (!isValidDay(entry.dayOfWeek)) {
      push({
        kind: "PERIOD_VIOLATION",
        message: `O dia da semana ${entry.dayOfWeek} de "${entry.subjectName}" e invalido (use 1 a 6, segunda a sabado).`,
        entityIds: baseEntities,
        slot: slotOf(),
        suggestion: "Mova a aula para um dia entre segunda-feira (1) e sabado (6).",
      });
    }

    // --- vinculos disciplina / turma / docente ---
    const subject = subjectById.get(entry.subjectId);
    const group = groupById.get(entry.classGroupId);
    const teacher = teacherById.get(entry.teacherId);

    if (!subject) {
      push({
        kind: "SUBJECT_INCOMPLETE",
        message: `A entrada referencia a disciplina "${entry.subjectId}", que nao existe no cadastro.`,
        entityIds: baseEntities,
        slot: slotOf(),
        suggestion: "Remova a entrada ou recrie o vinculo com uma disciplina cadastrada.",
      });
    } else {
      if (!group) {
        push({
          kind: "SUBJECT_INCOMPLETE",
          message: `A disciplina "${subject.name}" referencia a turma "${entry.classGroupId}", que nao existe no cadastro.`,
          entityIds: baseEntities,
          slot: slotOf(),
          suggestion: "Remova a entrada ou vincule-a a uma turma cadastrada.",
        });
      } else if (group.courseId !== entry.courseId || subject.courseId !== entry.courseId) {
        push({
          kind: "SUBJECT_INCOMPLETE",
          message: `A entrada mistura vinculos: a disciplina "${subject.name}" (curso ${subject.courseId}) e a turma "${group.name}" (curso ${group.courseId}) nao pertencem ao curso ${entry.courseId}.`,
          entityIds: baseEntities,
          slot: slotOf(),
          suggestion: "Corrija o curso da turma/disciplina no cadastro ou remova a entrada.",
        });
      }
      if (subject.teacherId === null) {
        push({
          kind: "SUBJECT_INCOMPLETE",
          message: `A disciplina "${subject.name}" nao possui docente vinculado.`,
          entityIds: dedupe([entry.subjectId, entry.classGroupId]),
          slot: slotOf(),
          suggestion: "Vincule um docente a disciplina antes de inclui-la na grade.",
        });
      } else if (!teacher) {
        push({
          kind: "SUBJECT_INCOMPLETE",
          message: `A entrada referencia o docente "${entry.teacherId}", que nao existe no cadastro.`,
          entityIds: dedupe([entry.subjectId, entry.classGroupId, entry.teacherId]),
          slot: slotOf(),
          suggestion: "Corrija o docente da entrada ou cadastre-o no sistema.",
        });
      } else if (subject.teacherId !== entry.teacherId) {
        push({
          kind: "SUBJECT_INCOMPLETE",
          message: `A disciplina "${subject.name}" esta vinculada ao docente "${teacherNameOf(subject.teacherId)}", mas a entrada referencia "${teacher.name}".`,
          entityIds: dedupe([entry.subjectId, entry.classGroupId, entry.teacherId, subject.teacherId]),
          slot: slotOf(),
          suggestion:
            "Substitua o docente da entrada pelo vinculado a disciplina ou corrija o vinculo no cadastro.",
        });
      }
    }

    // --- disponibilidade do docente (sem registro = INDISPONIVEL) ---
    if (teacher && isValidDay(entry.dayOfWeek)) {
      const status: AvailabilityStatus | undefined = getAvailabilityStatus(
        context,
        entry.teacherId,
        entry.dayOfWeek,
        entry.lessonNumber,
      );
      if (status === undefined) {
        push({
          kind: "TEACHER_UNAVAILABLE",
          message: `O docente "${teacher.name}" nao possui registro de disponibilidade na ${diaSemanaPt(entry.dayOfWeek)}, aula ${entry.lessonNumber} (tratado como INDISPONIVEL), mas tem a aula de "${entry.subjectName}".`,
          entityIds: dedupe([entry.teacherId, entry.subjectId]),
          slot: slotOf(),
          suggestion:
            "Mova a aula para um slot livre ou registre status AVAILABLE para o docente nesse horario.",
        });
      } else if (status !== "AVAILABLE") {
        push({
          kind: "TEACHER_UNAVAILABLE",
          message: `O docente "${teacher.name}" esta com status ${status} na ${diaSemanaPt(entry.dayOfWeek)}, aula ${entry.lessonNumber}, mas tem a aula de "${entry.subjectName}".`,
          entityIds: dedupe([entry.teacherId, entry.subjectId]),
          slot: slotOf(),
          suggestion: "Mova a aula para um slot com status AVAILABLE ou atualize a disponibilidade do docente.",
        });
      }
    }
  }

  // --- professor duplicado no mesmo slot ---
  const teacherBuckets = collectCollisionBuckets(entries, (e) =>
    isValidDay(e.dayOfWeek) && Number.isInteger(e.lessonNumber)
      ? teacherSlotKey(e.teacherId, e.dayOfWeek, e.lessonNumber)
      : null,
  );
  for (const [key, bucket] of teacherBuckets) {
    const first = bucket[0];
    if (!first || bucket.length < 2) continue;
    const [teacherId] = splitOnce(key, "|");
    const detalhe = bucket
      .map((e) => `turma "${groupNameOf(e.classGroupId)}" ("${e.subjectName}")`)
      .join(" e ");
    push({
      kind: "TEACHER_DOUBLE_BOOKED",
      message: `O docente "${teacherNameOf(teacherId)}" esta em ${bucket.length} aulas ao mesmo tempo (${diaSemanaPt(first.dayOfWeek)}, aula ${first.lessonNumber}): ${detalhe}.`,
      entityIds: dedupe([teacherId, ...bucket.flatMap((e) => [e.classGroupId, e.subjectId])]),
      slot: { dayOfWeek: first.dayOfWeek, lessonNumber: first.lessonNumber },
      suggestion: "Mova uma das aulas do docente para outro horario livre na semana.",
    });
  }

  // --- turma duplicada no mesmo slot ---
  const groupBuckets = collectCollisionBuckets(entries, (e) =>
    isValidDay(e.dayOfWeek) && Number.isInteger(e.lessonNumber)
      ? groupSlotKey(e.classGroupId, e.dayOfWeek, e.lessonNumber)
      : null,
  );
  for (const [key, bucket] of groupBuckets) {
    const first = bucket[0];
    if (!first || bucket.length < 2) continue;
    const [groupId] = splitOnce(key, "|");
    push({
      kind: "GROUP_DOUBLE_BOOKED",
      message: `A turma "${groupNameOf(groupId)}" tem ${bucket.length} aulas na mesma posicao (${diaSemanaPt(first.dayOfWeek)}, aula ${first.lessonNumber}): ${bucket
        .map((e) => `"${e.subjectName}"`)
        .join(" e ")}.`,
      entityIds: dedupe([groupId, ...bucket.flatMap((e) => [e.teacherId, e.subjectId])]),
      slot: { dayOfWeek: first.dayOfWeek, lessonNumber: first.lessonNumber },
      suggestion: "Mova uma das aulas para outro horario livre da turma.",
    });
  }

  // --- carga semanal por disciplina x turma ---
  const loadCounts = new Map<string, { count: number; sample: ScheduleEntryDTO }>();
  for (const entry of entries) {
    if (!subjectById.has(entry.subjectId)) continue;
    const key = `${entry.classGroupId}|${entry.subjectId}`;
    const current = loadCounts.get(key);
    if (current) current.count += 1;
    else loadCounts.set(key, { count: 1, sample: entry });
  }
  for (const [key, { count, sample }] of loadCounts) {
    const [, subjectId] = splitOnce(key, "|");
    const subject = subjectById.get(subjectId);
    if (!subject) continue;
    const entityIds = dedupe([sample.subjectId, sample.classGroupId]);
    const turma = groupNameOf(sample.classGroupId);
    if (count < subject.weeklyLessons) {
      push({
        kind: "SUBJECT_INCOMPLETE",
        message: `A disciplina "${subject.name}" da turma "${turma}" tem ${count} de ${subject.weeklyLessons} aulas semanais alocadas.`,
        entityIds,
        suggestion:
          count === 0
            ? `Adicione ${subject.weeklyLessons} aula(s) dessa disciplina na grade da turma.`
            : `Gere novamente o horario ou adicione mais ${subject.weeklyLessons - count} aula(s) em slots livres.`,
      });
    } else if (count > subject.weeklyLessons) {
      push({
        kind: "LOAD_MISMATCH",
        message: `A disciplina "${subject.name}" da turma "${turma}" tem ${count} aulas alocadas, excedendo a carga semanal de ${subject.weeklyLessons}.`,
        entityIds,
        suggestion: `Remova ${count - subject.weeklyLessons} aula(s) dessa disciplina na turma.`,
      });
    }
  }

  return sortConflicts([...found.values()]);
}

/**
 * Avalia mover uma entrada existente para outro slot. Retorna somente os
 * conflitos causados pelo movimento: itens cujo slot e o destino E que
 * envolvem as entidades da entrada movida. Conflitos pre-existentes alheios
 * ao movimento NAO bloqueiam. Entrada inexistente -> ok=false sem conflitos.
 */
export function validateMove(
  entries: ScheduleEntryDTO[],
  entryId: string,
  target: SlotRef,
  context: GenerationContext,
): { ok: boolean; conflicts: ConflictItem[] } {
  const moved = entries.find((e) => e.id === entryId);
  if (!moved) {
    return { ok: false, conflicts: [] };
  }

  const hypothetical = entries.map((e) =>
    e.id === entryId
      ? { ...e, dayOfWeek: target.dayOfWeek, lessonNumber: target.lessonNumber }
      : e,
  );

  const all = validateSchedule(hypothetical, context);
  const movedEntities = new Set([moved.teacherId, moved.classGroupId, moved.subjectId]);

  const conflicts = all.filter(
    (c) =>
      c.slot !== undefined &&
      c.slot.dayOfWeek === target.dayOfWeek &&
      c.slot.lessonNumber === target.lessonNumber &&
      c.entityIds.some((id) => movedEntities.has(id)),
  );

  return { ok: conflicts.length === 0, conflicts };
}
