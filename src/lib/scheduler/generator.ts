import type {
  ConflictItem,
  DayOfWeek,
  GenerateResult,
  GenerationContext,
  ScheduleEntryDTO,
} from "../kronos/types";
import {
  compareStrings,
  dedupe,
  groupSlotKey,
  isTeacherAvailable,
  teacherSlotKey,
} from "./internal";
import { validateSchedule } from "./validator";

interface Demand {
  classGroupId: string;
  classGroupName: string;
  courseId: string;
  periodId: string;
  lessonsCount: number;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  weeklyLessons: number;
}

interface GroupSubjectPair {
  classGroupId: string;
  classGroupName: string;
  courseId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  weeklyLessons: number;
}

interface Candidate {
  dayOfWeek: DayOfWeek;
  lessonNumber: number;
  sameSubjectOnDay: number;
}

type SlotOrNull = { dayOfWeek: DayOfWeek; lessonNumber: number } | null;

const WEEK_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6];
const MAX_SEARCH_NODES = 50_000;

/** Pares turma x disciplina com docente vinculado, em ordem deterministica. */
function collectPairs(context: GenerationContext): GroupSubjectPair[] {
  const courseById = new Map(context.courses.map((c) => [c.id, c]));
  const teacherById = new Map(context.teachers.map((t) => [t.id, t]));
  const groupKey = (g: { id: string; name: string; courseId: string }): string =>
    `${courseById.get(g.courseId)?.code ?? ""}-${g.name}-${g.id}`;

  const pairs: GroupSubjectPair[] = [];
  const groupsSorted = [...context.classGroups].sort((a, b) =>
    compareStrings(groupKey(a), groupKey(b)),
  );
  for (const group of groupsSorted) {
    const subjects = context.subjects
      .filter((s) => s.courseId === group.courseId && s.teacherId !== null && s.weeklyLessons > 0)
      .sort((a, b) => b.weeklyLessons - a.weeklyLessons || compareStrings(a.id, b.id));
    for (const subject of subjects) {
      const teacherId = subject.teacherId ?? "";
      pairs.push({
        classGroupId: group.id,
        classGroupName: group.name,
        courseId: group.courseId,
        subjectId: subject.id,
        subjectName: subject.name,
        teacherId,
        teacherName: teacherById.get(teacherId)?.name ?? teacherId,
        weeklyLessons: subject.weeklyLessons,
      });
    }
  }
  return pairs;
}

/**
 * Gera um horario completo de forma deterministica (mesmo contexto => mesma grade):
 * - heuristica de grau: disciplinas de maior carga semanal primeiro;
 * - cada turma alocada integralmente no periodo do seu periodId (vinculo manual);
 * - candidatos ordenados por espalhamento semanal da disciplina, depois dia e aula;
 * - backtracking cronologico com orcamento de nos e reparo pelo melhor
 *   estado parcial encontrado.
 */
export function generate(context: GenerationContext): GenerateResult {
  const conflicts: ConflictItem[] = [];

  // Pre-checagem: disciplinas no escopo das turmas sem docente vinculado.
  const groupCourseIds = new Set(context.classGroups.map((g) => g.courseId));
  for (const subject of [...context.subjects]
    .filter((s) => s.weeklyLessons > 0 && s.teacherId === null && groupCourseIds.has(s.courseId))
    .sort((a, b) => compareStrings(a.id, b.id))) {
    conflicts.push({
      kind: "SUBJECT_INCOMPLETE",
      message: `A disciplina "${subject.name}" nao possui docente vinculado e nao pode ser alocada na grade.`,
      entityIds: [subject.id],
      suggestion: "Vincule um docente a disciplina e gere o horario novamente.",
    });
  }

  const pairs = collectPairs(context);
  const required = pairs.reduce((sum, p) => sum + p.weeklyLessons, 0);

  if (required > 0 && context.periods.length === 0) {
    conflicts.push({
      kind: "PERIOD_VIOLATION",
      message: "Nenhum periodo configurado: impossivel montar a grade de horarios.",
      entityIds: [],
      suggestion: "Cadastre ao menos um periodo com aulas antes de gerar o horario.",
    });
    return finish([], conflicts, required, false);
  }

  // Vinculo manual turma->periodo: o periodId vem da propria turma (context.classGroups).
  // A turma inteira e alocada no periodo escolhido; periodos sem turma ficam vazios.
  const periodById = new Map(context.periods.map((p) => [p.id, p]));
  const groupById = new Map(context.classGroups.map((g) => [g.id, g]));

  const demands: Demand[] = [];
  const invalidPeriodGroups = new Set<string>();
  for (const pair of pairs) {
    const group = groupById.get(pair.classGroupId);
    const period = group ? periodById.get(group.periodId) : undefined;
    if (!period) {
      invalidPeriodGroups.add(pair.classGroupId);
      continue;
    }
    demands.push({ ...pair, periodId: period.id, lessonsCount: period.lessonsCount });
  }

  for (const groupId of invalidPeriodGroups) {
    const group = groupById.get(groupId)!;
    conflicts.push({
      kind: "PERIOD_VIOLATION",
      message: `A turma "${group.name}" esta vinculada ao periodo "${group.periodId}", que nao existe no cadastro.`,
      entityIds: [group.id],
      suggestion: "Vincule a turma a um periodo cadastrado antes de gerar o horario.",
    });
  }

  // Unidades de aula (uma por licao semanal), demanda por vez (grau desc).
  const unitDemandIndex: number[] = [];
  demands.forEach((demand, index) => {
    for (let i = 0; i < demand.weeklyLessons; i++) unitDemandIndex.push(index);
  });

  const groupBusy = new Set<string>();
  const teacherBusy = new Set<string>();
  const assigned: SlotOrNull[] = new Array<SlotOrNull>(unitDemandIndex.length).fill(null);
  const dayCountByDemand: number[][] = demands.map(() => new Array<number>(7).fill(0));

  let nodes = 0;
  let budgetExceeded = false;
  let bestAssignedCount = -1;
  let bestAssignment: SlotOrNull[] = [];

  const countAssigned = (): number => assigned.reduce<number>((n, s) => (s ? n + 1 : n), 0);
  const snapshotIfBetter = () => {
    const count = countAssigned();
    if (count > bestAssignedCount) {
      bestAssignedCount = count;
      bestAssignment = [...assigned];
    }
  };

  const candidatesFor = (demandIndex: number): Candidate[] => {
    const demand = demands[demandIndex]!;
    const dayCounts = dayCountByDemand[demandIndex]!;
    const candidates: Candidate[] = [];
    for (const day of WEEK_DAYS) {
      for (let lesson = 1; lesson <= demand.lessonsCount; lesson++) {
        if (groupBusy.has(groupSlotKey(demand.classGroupId, day, lesson))) continue;
        if (teacherBusy.has(teacherSlotKey(demand.teacherId, day, lesson))) continue;
        if (!isTeacherAvailable(context, demand.teacherId, day, lesson)) continue;
        candidates.push({ dayOfWeek: day, lessonNumber: lesson, sameSubjectOnDay: dayCounts[day]! });
      }
    }
    return candidates.sort(
      (a, b) =>
        a.sameSubjectOnDay - b.sameSubjectOnDay ||
        a.dayOfWeek - b.dayOfWeek ||
        a.lessonNumber - b.lessonNumber,
    );
  };

  const place = (unit: number, demandIndex: number, cand: Candidate): void => {
    const demand = demands[demandIndex]!;
    const dayCounts = dayCountByDemand[demandIndex]!;
    assigned[unit] = { dayOfWeek: cand.dayOfWeek, lessonNumber: cand.lessonNumber };
    groupBusy.add(groupSlotKey(demand.classGroupId, cand.dayOfWeek, cand.lessonNumber));
    teacherBusy.add(teacherSlotKey(demand.teacherId, cand.dayOfWeek, cand.lessonNumber));
    dayCounts[cand.dayOfWeek] = (dayCounts[cand.dayOfWeek] ?? 0) + 1;
  };

  const unplace = (unit: number, demandIndex: number, cand: Candidate): void => {
    const demand = demands[demandIndex]!;
    const dayCounts = dayCountByDemand[demandIndex]!;
    assigned[unit] = null;
    groupBusy.delete(groupSlotKey(demand.classGroupId, cand.dayOfWeek, cand.lessonNumber));
    teacherBusy.delete(teacherSlotKey(demand.teacherId, cand.dayOfWeek, cand.lessonNumber));
    dayCounts[cand.dayOfWeek] = (dayCounts[cand.dayOfWeek] ?? 1) - 1;
  };

  const search = (unit: number): boolean => {
    if (unit >= unitDemandIndex.length) return true;
    if (++nodes > MAX_SEARCH_NODES) {
      budgetExceeded = true;
      snapshotIfBetter();
      return false;
    }
    const demandIndex = unitDemandIndex[unit]!;
    for (const cand of candidatesFor(demandIndex)) {
      place(unit, demandIndex, cand);
      if (search(unit + 1)) return true;
      unplace(unit, demandIndex, cand);
      if (budgetExceeded) break;
    }
    snapshotIfBetter();
    return false;
  };

  const complete = search(0);
  const solution: SlotOrNull[] = complete ? [...assigned] : bestAssignment;

  const entries: ScheduleEntryDTO[] = [];
  solution.forEach((slot, unit) => {
    if (!slot) return;
    const demand = demands[unitDemandIndex[unit]!]!;
    entries.push({
      id: "",
      courseId: demand.courseId,
      classGroupId: demand.classGroupId,
      periodId: demand.periodId,
      subjectId: demand.subjectId,
      subjectName: demand.subjectName,
      teacherId: demand.teacherId,
      teacherName: demand.teacherName,
      dayOfWeek: slot.dayOfWeek,
      lessonNumber: slot.lessonNumber,
    });
  });

  // Reparo/relatorio: unidades nao alocadas viram conflitos acionaveis.
  const missingByDemand = new Map<number, number>();
  solution.forEach((slot, unit) => {
    if (slot) return;
    const demandIndex = unitDemandIndex[unit]!;
    missingByDemand.set(demandIndex, (missingByDemand.get(demandIndex) ?? 0) + 1);
  });
  for (const [demandIndex, missing] of missingByDemand) {
    const demand = demands[demandIndex]!;
    const cause = budgetExceeded
      ? "o limite de busca foi atingido"
      : "os slots livres do periodo e a disponibilidade do docente sao insuficientes";
    conflicts.push({
      kind: "SUBJECT_INCOMPLETE",
      message: `Nao foi possivel alocar ${missing} de ${demand.weeklyLessons} aulas semanais de "${demand.subjectName}" para a turma "${demand.classGroupName}" (docente "${demand.teacherName}"): ${cause}.`,
      entityIds: dedupe([demand.subjectId, demand.classGroupId, demand.teacherId]),
      suggestion:
        "Amplie a disponibilidade do docente, reduza a carga semanal da disciplina ou libere slots conflitantes e gere novamente.",
    });
  }

  entries.sort(
    (a, b) =>
      compareStrings(a.classGroupId, b.classGroupId) ||
      a.dayOfWeek - b.dayOfWeek ||
      a.lessonNumber - b.lessonNumber ||
      compareStrings(a.subjectId, b.subjectId),
  );
  entries.forEach((entry, index) => {
    entry.id = `gen-${String(index + 1).padStart(3, "0")}`;
  });

  // Garantia final: a grade produzida precisa passar no validador integral.
  const seen = new Set(conflicts.map(keyOfConflict));
  for (const item of validateSchedule(entries, context)) {
    const key = keyOfConflict(item);
    if (!seen.has(key)) {
      seen.add(key);
      conflicts.push(item);
    }
  }

  const ok = conflicts.length === 0 && entries.length === required;
  return finish(entries, conflicts, required, ok);
}

function keyOfConflict(item: ConflictItem): string {
  return `${item.kind}|${item.message}`;
}

function finish(
  entries: ScheduleEntryDTO[],
  conflicts: ConflictItem[],
  required: number,
  ok: boolean,
): GenerateResult {
  return {
    ok,
    entries,
    conflicts,
    stats: {
      placed: entries.length,
      required,
      teachersUsed: new Set(entries.map((e) => e.teacherId)).size,
    },
  };
}
