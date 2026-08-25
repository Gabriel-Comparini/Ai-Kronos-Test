import { describe, expect, it } from "vitest";
import type { GenerationContext, ScheduleEntryDTO, SlotRef } from "../kronos/types";
import { generate } from "./generator";
import { validateSchedule, validateMove } from "./validator";
import {
  baseContext,
  COURSE_INF,
  GROUP_1A,
  GROUP_2A,
  makeEntry,
  TEACHERS,
} from "./fixtures";

/**
 * Mini-cenario com 2 turmas x 2 disciplinas:
 * m1 g1/PROG/Ana seg1 | m2 g2/BD/Bruno seg1 | m5 g2/BD/Bruno seg1
 * m3 g1/BD/Bruno ter1 | m4 g2/PROG/Ana qua1
 * - m2 x m5 colidem de proposito (conflito pre-existente alheio aos movimentos);
 * - cargas ficam incompletas (sem slot) para provar que nada disso bloqueia
 *   movimentos validos;
 * - m1 -> qua1 isola colisao de professor; m3 -> seg1 isola colisao de turma.
 */
function moveScenario(): { context: GenerationContext; entries: ScheduleEntryDTO[] } {
  const context: GenerationContext = {
    periods: [{ id: "p1", number: 1, lessonsCount: 6 }],
    courses: [{ ...COURSE_INF }],
    classGroups: [{ ...GROUP_1A }, { ...GROUP_2A }],
    subjects: [
      { id: "s-prog", name: "Programacao", code: "PROG", courseId: COURSE_INF.id, weeklyLessons: 2, teacherId: "t-ana" },
      { id: "s-bd", name: "Banco de Dados", code: "BD", courseId: COURSE_INF.id, weeklyLessons: 2, teacherId: "t-bruno" },
    ],
    teachers: [TEACHERS[0]!, TEACHERS[1]!],
    availability: {
      "t-ana": {
        "1-1": "AVAILABLE",
        "1-3": "AVAILABLE",
        "1-4": "AVAILABLE",
        "2-1": "AVAILABLE",
        "3-1": "AVAILABLE",
      },
      "t-bruno": {
        "1-1": "AVAILABLE",
        "1-3": "AVAILABLE",
        "2-1": "AVAILABLE",
        "2-2": "AVAILABLE",
      },
    },
  };

  const entries = [
    makeEntry({ id: "m1", periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-prog", subjectName: "Programacao", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 1, lessonNumber: 1 }),
    makeEntry({ id: "m2", periodId: "p1", classGroupId: GROUP_2A.id, subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", dayOfWeek: 1, lessonNumber: 1 }),
    makeEntry({ id: "m5", periodId: "p1", classGroupId: GROUP_2A.id, subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", dayOfWeek: 1, lessonNumber: 1 }),
    makeEntry({ id: "m3", periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", dayOfWeek: 2, lessonNumber: 1 }),
    makeEntry({ id: "m4", periodId: "p1", classGroupId: GROUP_2A.id, subjectId: "s-prog", subjectName: "Programacao", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 3, lessonNumber: 1 }),
  ];
  return { context, entries };
}

describe("validateMove", () => {
  it("permite movimento valido para slot livre e compativel", () => {
    const { context, entries } = moveScenario();

    const result = validateMove(entries, "m1", { dayOfWeek: 1, lessonNumber: 3 }, context);

    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
  });

  it("bloqueia movimento que duplica o professor no destino", () => {
    const { context, entries } = moveScenario();

    // qua1 tem m4 (Ana, turma 2): colisao somente de professor.
    const result = validateMove(entries, "m1", { dayOfWeek: 3, lessonNumber: 1 }, context);

    expect(result.ok).toBe(false);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]!.kind).toBe("TEACHER_DOUBLE_BOOKED");
    expect(result.conflicts[0]!.slot).toEqual({ dayOfWeek: 3, lessonNumber: 1 });
    expect(result.conflicts[0]!.entityIds).toContain("t-ana");
    expect(result.conflicts[0]!.suggestion).toBeTruthy();
  });

  it("bloqueia movimento que duplica a turma no destino", () => {
    const { context, entries } = moveScenario();

    // seg1 tem m1 (turma 1): colisao de turma ao mover m3.
    const result = validateMove(entries, "m3", { dayOfWeek: 1, lessonNumber: 1 }, context);

    expect(result.ok).toBe(false);
    const groupConflict = result.conflicts.find((c) => c.kind === "GROUP_DOUBLE_BOOKED");
    expect(groupConflict).toBeDefined();
    expect(groupConflict!.slot).toEqual({ dayOfWeek: 1, lessonNumber: 1 });
    expect(groupConflict!.entityIds).toContain(GROUP_1A.id);
    expect(groupConflict!.suggestion).toBeTruthy();
  });

  it("bloqueia movimento para slot onde o docente esta indisponivel", () => {
    const { context, entries } = moveScenario();
    context.availability["t-ana"]!["1-4"] = "UNAVAILABLE";

    const result = validateMove(entries, "m1", { dayOfWeek: 1, lessonNumber: 4 }, context);

    expect(result.ok).toBe(false);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]!.kind).toBe("TEACHER_UNAVAILABLE");
    expect(result.conflicts[0]!.slot).toEqual({ dayOfWeek: 1, lessonNumber: 4 });
  });

  it("bloqueia movimento para slot sem registro de disponibilidade", () => {
    const { context, entries } = moveScenario();
    // "1-6" nao existe na grade de disponibilidade -> INDISPONIVEL por padrao.
    const result = validateMove(entries, "m1", { dayOfWeek: 1, lessonNumber: 6 }, context);

    expect(result.ok).toBe(false);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]!.kind).toBe("TEACHER_UNAVAILABLE");
    expect(result.conflicts[0]!.message).toContain("INDISPONIVEL");
  });

  it("bloqueia movimento para aula fora do intervalo do periodo", () => {
    const { context, entries } = moveScenario();

    const result = validateMove(entries, "m1", { dayOfWeek: 1, lessonNumber: 9 }, context);

    expect(result.ok).toBe(false);
    expect(result.conflicts.some((c) => c.kind === "PERIOD_VIOLATION")).toBe(true);
  });

  it("movimento para o proprio slot eh valido (idempotente)", () => {
    const { context, entries } = moveScenario();

    const result = validateMove(entries, "m1", { dayOfWeek: 1, lessonNumber: 1 }, context);

    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
  });

  it("conflito pre-existente alheio nao bloqueia movimento valido", () => {
    const { context, entries } = moveScenario();
    // A grade ja contem colisoes (m2 x m5) e cargas incompletas...
    expect(validateSchedule(entries, context).length).toBeGreaterThan(0);

    // ...mesmo assim, mover m1 para um slot livre continua valido.
    const result = validateMove(entries, "m1", { dayOfWeek: 1, lessonNumber: 3 }, context);
    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
  });

  it("nao muta as entradas recebidas", () => {
    const { context, entries } = moveScenario();
    const snapshot = JSON.stringify(entries);

    validateMove(entries, "m1", { dayOfWeek: 3, lessonNumber: 1 }, context);

    expect(JSON.stringify(entries)).toBe(snapshot);
  });

  it("entrada inexistente retorna ok=false sem conflitos", () => {
    const { context, entries } = moveScenario();

    const result = validateMove(entries, "e-nao-existe", { dayOfWeek: 1, lessonNumber: 3 }, context);

    expect(result.ok).toBe(false);
    expect(result.conflicts).toEqual([]);
  });
});

describe("validateMove — integracao com grade gerada", () => {
  it("move uma aula da grade valida para slot livre compativel", () => {
    const context = baseContext();
    const generated = generate(context);
    expect(generated.ok).toBe(true);

    const first = generated.entries[0]!;
    const target = findFreeCompatibleSlot(first, generated.entries, context);
    const result = validateMove(generated.entries, first.id, target, context);

    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
  });

  it("recusa mover aula da grade valida para slot ocupado pela mesma turma", () => {
    const context = baseContext();
    const generated = generate(context);

    const first = generated.entries[0]!;
    const mate = generated.entries.find(
      (e) =>
        e.classGroupId === first.classGroupId &&
        !(e.dayOfWeek === first.dayOfWeek && e.lessonNumber === first.lessonNumber),
    );
    expect(mate).toBeDefined();

    const result = validateMove(
      generated.entries,
      first.id,
      { dayOfWeek: mate!.dayOfWeek, lessonNumber: mate!.lessonNumber },
      context,
    );

    expect(result.ok).toBe(false);
    expect(result.conflicts.length).toBeGreaterThan(0);
  });
});

/** Primeiro slot livre para a turma E o docente da entrada, com status AVAILABLE. */
function findFreeCompatibleSlot(
  entry: ScheduleEntryDTO,
  entries: ScheduleEntryDTO[],
  context: GenerationContext,
): SlotRef {
  const lessonsCount =
    context.periods.find((p) => p.id === entry.periodId)?.lessonsCount ?? 6;
  for (let day = 1; day <= 5; day++) {
    for (let lesson = 1; lesson <= lessonsCount; lesson++) {
      if (entry.dayOfWeek === day && entry.lessonNumber === lesson) continue;
      const occupiedByGroup = entries.some(
        (e) =>
          e.classGroupId === entry.classGroupId &&
          e.dayOfWeek === day &&
          e.lessonNumber === lesson,
      );
      if (occupiedByGroup) continue;
      const occupiedByTeacher = entries.some(
        (e) => e.teacherId === entry.teacherId && e.dayOfWeek === day && e.lessonNumber === lesson,
      );
      if (occupiedByTeacher) continue;
      if (context.availability[entry.teacherId]?.[`${day}-${lesson}`] !== "AVAILABLE") continue;
      return { dayOfWeek: day as SlotRef["dayOfWeek"], lessonNumber: lesson };
    }
  }
  throw new Error("nenhum slot livre compativel encontrado");
}
