"use client";

import type { ConflictItem, GenerationContext } from "@/lib/kronos/types";

export function assignedPeriodIndex(groupIndex: number, periodCount: number): number {
  if (periodCount <= 0) return 0;
  return groupIndex % periodCount;
}

export function precheckContext(ctx: GenerationContext): ConflictItem[] {
  const conflicts: ConflictItem[] = [];

  for (const subject of ctx.subjects) {
    if (!subject.teacherId) {
      conflicts.push({
        kind: "SUBJECT_INCOMPLETE",
        message: `A disciplina ${subject.name} (${subject.code}) está sem docente responsável.`,
        entityIds: [subject.id],
        suggestion: "Vincule um docente à disciplina antes de gerar.",
      });
    }
  }

  const sortedGroups = [...ctx.classGroups].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR"),
  );

  const groupsPerCourse = new Map<string, number>();
  for (const group of ctx.classGroups) {
    groupsPerCourse.set(group.courseId, (groupsPerCourse.get(group.courseId) ?? 0) + 1);
  }

  sortedGroups.forEach((group, index) => {
    const period = ctx.periods[assignedPeriodIndex(index, ctx.periods.length)];
    const capacity = 6 * (period?.lessonsCount ?? 0);
    const demand = ctx.subjects
      .filter((s) => s.courseId === group.courseId && s.teacherId)
      .reduce((acc, s) => acc + s.weeklyLessons, 0);

    if (demand === 0) {
      conflicts.push({
        kind: "SUBJECT_INCOMPLETE",
        message: `A turma ${group.name} não possui disciplinas com docente vinculado.`,
        entityIds: [group.id],
        suggestion: "Cadastre disciplinas com docente para este curso.",
      });
    } else if (demand > capacity) {
      conflicts.push({
        kind: "LOAD_MISMATCH",
        message: `A turma ${group.name} precisa de ${demand} aulas por semana, mas o período comporta apenas ${capacity}.`,
        entityIds: [group.id],
        suggestion: "Reduza cargas semanais ou aumente as aulas do período.",
      });
    }
  });

  const demandByTeacher = new Map<string, number>();
  for (const subject of ctx.subjects) {
    if (!subject.teacherId) continue;
    const multiplier = groupsPerCourse.get(subject.courseId) ?? 0;
    demandByTeacher.set(
      subject.teacherId,
      (demandByTeacher.get(subject.teacherId) ?? 0) + subject.weeklyLessons * multiplier,
    );
  }

  for (const teacher of ctx.teachers) {
    const demand = demandByTeacher.get(teacher.id) ?? 0;
    if (demand === 0) continue;
    let supply = 0;
    const slots = ctx.availability[teacher.id];
    if (slots) {
      for (const value of Object.values(slots)) {
        if (value === "AVAILABLE") supply += 1;
      }
    }
    if (demand > supply) {
      conflicts.push({
        kind: "LOAD_MISMATCH",
        message: `${teacher.name} precisa lecionar ${demand} aulas por semana, mas possui apenas ${supply} horários disponíveis.`,
        entityIds: [teacher.id],
        suggestion: "Amplie a disponibilidade do docente ou redistribua disciplinas.",
      });
    }
  }

  return conflicts;
}
