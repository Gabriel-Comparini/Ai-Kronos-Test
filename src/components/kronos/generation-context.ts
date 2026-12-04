"use client";

import type { ConflictItem, GenerationContext } from "@/lib/kronos/types";

export function precheckContext(ctx: GenerationContext): ConflictItem[] {
  const conflicts: ConflictItem[] = [];

  if (ctx.periods.length === 0) {
    conflicts.push({
      kind: "PERIOD_VIOLATION",
      message: "Nenhum período letivo cadastrado no sistema.",
      entityIds: [],
      suggestion: "Acesse Períodos e cadastre ao menos um período antes de gerar.",
    });
  }

  if (ctx.classGroups.length === 0) {
    conflicts.push({
      kind: "SUBJECT_INCOMPLETE",
      message: "Nenhuma turma cadastrada para gerar horários.",
      entityIds: [],
      suggestion: "Cadastre ao menos uma turma vinculada a um curso e período.",
    });
  }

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

  sortedGroups.forEach((group) => {
    const period = ctx.periods.find((p) => p.id === group.periodId);
    if (!period) {
      conflicts.push({
        kind: "PERIOD_VIOLATION",
        message: `A turma ${group.name} está vinculada a um período inválido ou removido.`,
        entityIds: [group.id],
        suggestion: "Edite a turma e vincule-a a um período cadastrado.",
      });
      return;
    }
    const capacity = 6 * period.lessonsCount;
    const demand = ctx.subjects
      .filter((s) => s.courseId === group.courseId && s.teacherId)
      .reduce((acc, s) => acc + s.weeklyLessons, 0);
    const periodLabel = `do período ${period.number}`;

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
        message: `A turma ${group.name} (${periodLabel}) precisa de ${demand} aulas por semana, mas comporta apenas ${capacity}.`,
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
