import { describe, expect, it } from "vitest";
import { generate } from "./generator";
import { validateSchedule } from "./validator";
import * as publicApi from "./index";
import {
  baseContext,
  buildAvailability,
  COURSE_INF,
  GROUP_1A,
  GROUP_2A,
  PERIODS,
} from "./fixtures";

describe("generate", () => {
  it("gera horario completo e valido no cenario realista do seed", () => {
    const context = baseContext();
    const result = generate(context);

    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
    expect(result.stats.required).toBe(42);
    expect(result.stats.placed).toBe(42);
    expect(result.stats.teachersUsed).toBe(3);

    // Toda demanda turma x disciplina cumpre a carga semanal.
    for (const group of [GROUP_1A, GROUP_2A]) {
      for (const subject of context.subjects) {
        const count = result.entries.filter(
          (e) => e.classGroupId === group.id && e.subjectId === subject.id,
        ).length;
        expect(count, `${group.name} x ${subject.code}`).toBe(subject.weeklyLessons);
      }
    }

    // A grade gerada passa integralmente no validador.
    expect(validateSchedule(result.entries, context)).toEqual([]);

    // Ids unicos e ordenacao estavel.
    const ids = result.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("deterministico: mesmo contexto produz exatamente a mesma grade", () => {
    const a = generate(baseContext());
    const b = generate(baseContext());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("aloca cada turma integralmente no periodo do seu periodId (sem round-robin)", () => {
    const result = generate(baseContext());
    const byGroup = (groupId: string) => result.entries.filter((e) => e.classGroupId === groupId);

    for (const entry of byGroup(GROUP_1A.id)) {
      expect(entry.periodId).toBe(GROUP_1A.periodId);
    }
    for (const entry of byGroup(GROUP_2A.id)) {
      expect(entry.periodId).toBe(GROUP_2A.periodId);
    }

    // Uma turma nunca recebe aulas fora do proprio periodo.
    const group1Periods = new Set(byGroup(GROUP_1A.id).map((e) => e.periodId));
    const group2Periods = new Set(byGroup(GROUP_2A.id).map((e) => e.periodId));
    expect(group1Periods).toEqual(new Set([GROUP_1A.periodId]));
    expect(group2Periods).toEqual(new Set([GROUP_2A.periodId]));
  });

  it("respeita o periodId manual independente da ordem dos periodos/turmas", () => {
    const context = baseContext();
    context.classGroups = [
      { ...GROUP_1A, periodId: PERIODS[2]!.id },
      { ...GROUP_2A, periodId: PERIODS[0]!.id },
    ];

    const result = generate(context);

    expect(result.ok).toBe(true);
    expect(validateSchedule(result.entries, context)).toEqual([]);
    for (const entry of result.entries) {
      const expected = entry.classGroupId === GROUP_1A.id ? PERIODS[2]!.id : PERIODS[0]!.id;
      expect(entry.periodId).toBe(expected);
    }
  });

  it("só aloca docentes em slots com status AVAILABLE", () => {
    const context = baseContext();
    const result = generate(context);
    expect(result.ok).toBe(true);

    for (const entry of result.entries) {
      const status = context.availability[entry.teacherId]?.[
        `${entry.dayOfWeek}-${entry.lessonNumber}`
      ];
      expect(status).toBe("AVAILABLE");
    }

    // Respeita as exclusoes do seed mesmo com folga de slots.
    const anaQui56 = result.entries.filter(
      (e) => e.teacherId === "t-ana" && e.dayOfWeek === 4 && e.lessonNumber >= 5,
    );
    expect(anaQui56).toEqual([]);
  });

  it("docente sem nenhum registro de disponibilidade fica INDISPONIVEL", () => {
    const context = baseContext();
    delete context.availability["t-ana"];

    const result = generate(context);

    expect(result.ok).toBe(false);
    expect(result.entries.some((e) => e.teacherId === "t-ana")).toBe(false);
    const incompletes = result.conflicts.filter((c) => c.kind === "SUBJECT_INCOMPLETE");
    expect(incompletes.length).toBeGreaterThan(0);
    expect(incompletes.some((c) => c.message.includes("Ana Souza"))).toBe(true);
    expect(incompletes.every((c) => c.suggestion)).toBe(true);
    expect(result.stats.placed).toBeLessThan(result.stats.required);
  });

  it("disponibilidade insuficiente gera carga incompleta acionavel", () => {
    const context = baseContext();
    // Carla so pode segunda-feira, aula 1: RED (3) + ING (2) por turma = 10 aulas exigidas.
    context.availability = buildAvailability();
    context.availability["t-carla"] = { "1-1": "AVAILABLE" };

    const result = generate(context);

    expect(result.ok).toBe(false);
    expect(result.entries.filter((e) => e.teacherId === "t-carla").length).toBeLessThanOrEqual(2);
    const shortfall = result.conflicts.find(
      (c) => c.kind === "SUBJECT_INCOMPLETE" && c.message.includes("Nao foi possivel alocar"),
    );
    expect(shortfall).toBeDefined();
    expect(shortfall!.message).toContain("Carla Nunes");
    expect(shortfall!.entityIds).toContain("t-carla");
    expect(shortfall!.suggestion).toBeTruthy();
    expect(result.stats.placed).toBeLessThan(result.stats.required);
  });

  it("disciplina sem docente vira conflito de pre-checagem sem bloquear o resto", () => {
    const context = baseContext();
    context.subjects.push({
      id: "s-sem-doc",
      name: "Projeto Integrador",
      code: "PJI",
      courseId: COURSE_INF.id,
      weeklyLessons: 2,
      teacherId: null,
    });

    const result = generate(context);

    const pre = result.conflicts.find((c) => c.entityIds.includes("s-sem-doc"));
    expect(pre).toBeDefined();
    expect(pre!.kind).toBe("SUBJECT_INCOMPLETE");
    expect(pre!.message).toContain("nao possui docente vinculado");
    expect(result.entries.some((e) => e.subjectId === "s-sem-doc")).toBe(false);
    // O restante da grade continua completo e valido.
    expect(result.stats.placed).toBe(result.stats.required);
    expect(result.stats.required).toBe(42);
    expect(validateSchedule(result.entries, context).every((c) => !c.entityIds.includes("s-sem-doc"))).toBe(true);
  });

  it("duas turmas vinculadas ao mesmo periodo sao alocadas juntas e valido", () => {
    const context = baseContext();
    context.periods = [{ ...PERIODS[0]! }];
    context.classGroups = [
      { ...GROUP_1A, periodId: PERIODS[0]!.id },
      { ...GROUP_2A, periodId: PERIODS[0]!.id },
    ];

    const result = generate(context);

    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
    expect(validateSchedule(result.entries, context)).toEqual([]);
    expect(result.entries.every((e) => e.periodId === PERIODS[0]!.id)).toBe(true);
  });

  it("turma com periodId inexistente vira PERIOD_VIOLATION acionavel (sem crash)", () => {
    const context = baseContext();
    context.classGroups = [
      { ...GROUP_1A },
      { ...GROUP_2A, periodId: "p-inexistente" },
    ];

    const result = generate(context);

    expect(result.ok).toBe(false);
    const violation = result.conflicts.find(
      (c) => c.kind === "PERIOD_VIOLATION" && c.entityIds.includes(GROUP_2A.id),
    );
    expect(violation).toBeDefined();
    expect(violation!.message).toContain(GROUP_2A.name);
    expect(violation!.message).toContain("p-inexistente");
    expect(violation!.suggestion).toBeTruthy();
    // A turma sem periodo valido nao gera entradas; as demais seguem normalmente.
    expect(result.entries.some((e) => e.classGroupId === GROUP_2A.id)).toBe(false);
    const group1Entries = result.entries.filter((e) => e.classGroupId === GROUP_1A.id);
    expect(group1Entries.length).toBeGreaterThan(0);
    expect(group1Entries.every((e) => e.periodId === GROUP_1A.periodId)).toBe(true);
    expect(result.stats.placed).toBeLessThan(result.stats.required);
  });
});

describe("API publica (index.ts)", () => {
  it("expoe generate, validateSchedule e validateMove", () => {
    expect(typeof publicApi.generate).toBe("function");
    expect(typeof publicApi.validateSchedule).toBe("function");
    expect(typeof publicApi.validateMove).toBe("function");
  });
});
