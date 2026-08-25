import { describe, expect, it } from "vitest";
import type { GenerationContext } from "../kronos/types";
import { generate } from "./generator";
import { validateSchedule } from "./validator";
import {
  baseContext,
  COURSE_INF,
  GROUP_1A,
  GROUP_2A,
  makeEntry,
  TEACHERS,
} from "./fixtures";

/** Mini-contexto: 1 periodo de 6 aulas, turma unica, disciplina X (1 aula, Ana). */
function miniContext(overrides: Partial<GenerationContext> = {}): GenerationContext {
  return {
    periods: [{ id: "p1", number: 1, lessonsCount: 6 }],
    courses: [{ ...COURSE_INF }],
    classGroups: [{ ...GROUP_1A }],
    subjects: [
      { id: "s-x", name: "Logica", code: "LOG", courseId: COURSE_INF.id, weeklyLessons: 1, teacherId: "t-ana" },
    ],
    teachers: [TEACHERS[0]!, TEACHERS[1]!],
    availability: {
      "t-ana": {
        "1-1": "AVAILABLE",
        "1-2": "AVAILABLE",
        "1-3": "AVAILABLE",
        "2-1": "AVAILABLE",
      },
    },
    ...overrides,
  };
}

describe("validateSchedule — colisoes de slot", () => {
  it("detecta professor duplicado no mesmo slot", () => {
    const context = baseContext();
    const entries = [
      makeEntry({ id: "a", subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", classGroupId: GROUP_1A.id, dayOfWeek: 1, lessonNumber: 3 }),
      makeEntry({ id: "b", subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", classGroupId: GROUP_2A.id, dayOfWeek: 1, lessonNumber: 3 }),
    ];

    const conflicts = validateSchedule(entries, context);

    const doubles = conflicts.filter((c) => c.kind === "TEACHER_DOUBLE_BOOKED");
    expect(doubles).toHaveLength(1);
    const item = doubles[0]!;
    expect(item.slot).toEqual({ dayOfWeek: 1, lessonNumber: 3 });
    expect(item.entityIds).toContain("t-bruno");
    expect(item.entityIds).toContain(GROUP_1A.id);
    expect(item.entityIds).toContain(GROUP_2A.id);
    expect(item.message).toContain("Bruno Lima");
    expect(item.message).toContain("INF 1A");
    expect(item.message).toContain("INF 2A");
    expect(item.suggestion).toBeTruthy();
  });

  it("detecta turma duplicada no mesmo slot", () => {
    const context = baseContext();
    const entries = [
      makeEntry({ id: "a", subjectId: "s-prog", subjectName: "Programacao", teacherId: "t-ana", teacherName: "Ana Souza", classGroupId: GROUP_1A.id, dayOfWeek: 2, lessonNumber: 4 }),
      makeEntry({ id: "b", subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", classGroupId: GROUP_1A.id, dayOfWeek: 2, lessonNumber: 4 }),
    ];

    const conflicts = validateSchedule(entries, context);

    const doubles = conflicts.filter((c) => c.kind === "GROUP_DOUBLE_BOOKED");
    expect(doubles).toHaveLength(1);
    const item = doubles[0]!;
    expect(item.slot).toEqual({ dayOfWeek: 2, lessonNumber: 4 });
    expect(item.entityIds).toContain(GROUP_1A.id);
    expect(item.entityIds).toContain("t-ana");
    expect(item.entityIds).toContain("t-bruno");
    expect(item.message).toContain("INF 1A");
    expect(item.suggestion).toBeTruthy();

    const teacherDoubles = conflicts.filter((c) => c.kind === "TEACHER_DOUBLE_BOOKED");
    expect(teacherDoubles).toEqual([]);
  });
});

describe("validateSchedule — disponibilidade docente", () => {
  it("detecta docente em slot sem registro (INDISPONIVEL por padrao)", () => {
    const context = baseContext(); // t-bruno sem registro em segunda, aulas 1 e 2
    const entries = [
      makeEntry({ subjectId: "s-bd", subjectName: "Banco de Dados", teacherId: "t-bruno", teacherName: "Bruno Lima", classGroupId: GROUP_1A.id, dayOfWeek: 1, lessonNumber: 1 }),
    ];

    const conflicts = validateSchedule(entries, context);

    // s-bd tem carga semanal 4: a unica entrada tambem gera SUBJECT_INCOMPLETE.
    const unavailable = conflicts.filter((c) => c.kind === "TEACHER_UNAVAILABLE");
    expect(unavailable).toHaveLength(1);
    expect(unavailable[0]!.message).toContain("INDISPONIVEL");
    expect(unavailable[0]!.message).toContain("Bruno Lima");
    expect(unavailable[0]!.slot).toEqual({ dayOfWeek: 1, lessonNumber: 1 });
    expect(unavailable[0]!.entityIds).toContain("t-bruno");
  });

  it("detecta docente com status explicito diferente de AVAILABLE", () => {
    const context = miniContext();
    context.availability["t-ana"]!["1-2"] = "BUSY";
    const entries = [
      makeEntry({ periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 1, lessonNumber: 2 }),
    ];

    const conflicts = validateSchedule(entries, context);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.kind).toBe("TEACHER_UNAVAILABLE");
    expect(conflicts[0]!.message).toContain("BUSY");
  });

  it("aceita docente com status AVAILABLE no slot", () => {
    const context = miniContext();
    const entries = [
      makeEntry({ periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 1, lessonNumber: 3 }),
    ];

    expect(validateSchedule(entries, context)).toEqual([]);
  });
});

describe("validateSchedule — carga semanal", () => {
  it("detecta carga incompleta (SUBJECT_INCOMPLETE)", () => {
    const context = miniContext({
      subjects: [
        { id: "s-x", name: "Logica", code: "LOG", courseId: COURSE_INF.id, weeklyLessons: 2, teacherId: "t-ana" },
      ],
    });
    const entries = [
      makeEntry({ id: "only", periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 1, lessonNumber: 1 }),
    ];

    const conflicts = validateSchedule(entries, context);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.kind).toBe("SUBJECT_INCOMPLETE");
    expect(conflicts[0]!.message).toContain("1 de 2 aulas semanais");
    expect(conflicts[0]!.message).toContain("Logica");
    expect(conflicts[0]!.entityIds).toContain("s-x");
    expect(conflicts[0]!.suggestion).toBeTruthy();
  });

  it("detecta excesso de aulas (LOAD_MISMATCH)", () => {
    const context = miniContext();
    const entries = [
      makeEntry({ id: "a", periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 1, lessonNumber: 1 }),
      makeEntry({ id: "b", periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 2, lessonNumber: 1 }),
    ];

    const conflicts = validateSchedule(entries, context);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.kind).toBe("LOAD_MISMATCH");
    expect(conflicts[0]!.message).toContain("excedendo a carga semanal de 1");
  });
});

describe("validateSchedule — periodos e vinculos", () => {
  it("detecta aula fora do intervalo do periodo (PERIOD_VIOLATION)", () => {
    const context = miniContext();
    const entries = [
      makeEntry({ periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-ana", teacherName: "Ana Souza", dayOfWeek: 1, lessonNumber: 7 }),
    ];

    const conflicts = validateSchedule(entries, context);

    // Aula 7 tambem nao tem registro de disponibilidade: 2 conflitos, 1 de periodo.
    const violations = conflicts.filter((c) => c.kind === "PERIOD_VIOLATION");
    expect(violations).toHaveLength(1);
    expect(violations[0]!.message).toContain("fora do intervalo 1 a 6");
    expect(violations[0]!.slot).toEqual({ dayOfWeek: 1, lessonNumber: 7 });
  });

  it("detecta dia da semana invalido e periodo inexistente", () => {
    const context = miniContext();
    const badDay = { ...makeEntry({ periodId: "p1" }), dayOfWeek: 7 as never };
    const badPeriod = makeEntry({ periodId: "p-inexistente" });

    const conflicts = validateSchedule([badDay, badPeriod], context);

    expect(conflicts.filter((c) => c.kind === "PERIOD_VIOLATION")).toHaveLength(2);
  });

  it("detecta vinculo disciplina-docente divergente (SUBJECT_INCOMPLETE)", () => {
    const context = miniContext();
    const entries = [
      makeEntry({ periodId: "p1", classGroupId: GROUP_1A.id, subjectId: "s-x", subjectName: "Logica", teacherId: "t-bruno", teacherName: "Bruno Lima", dayOfWeek: 1, lessonNumber: 1 }),
    ];

    const conflicts = validateSchedule(entries, context);

    expect(conflicts.some((c) => c.kind === "SUBJECT_INCOMPLETE" && c.message.includes("vinculada ao docente"))).toBe(true);
  });

  it("grade valida completa nao produz conflitos", () => {
    const context = baseContext();
    const generated = generate(context);
    expect(generated.ok).toBe(true);
    expect(validateSchedule(generated.entries, context)).toEqual([]);
  });
});
