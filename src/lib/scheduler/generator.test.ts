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

  it("distribui as turmas entre os periodos por round-robin", () => {
    const result = generate(baseContext());
    const byGroup = (groupId: string) => result.entries.filter((e) => e.classGroupId === groupId);

    for (const entry of byGroup(GROUP_1A.id)) {
      expect(entry.periodId).toBe(PERIODS[0]!.id);
    }
    for (const entry of byGroup(GROUP_2A.id)) {
      expect(entry.periodId).toBe(PERIODS[1]!.id);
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

  it("periodo unico compartilhado pelas duas turmas continua valido", () => {
    const context = baseContext();
    context.periods = [{ ...PERIODS[0]! }];

    const result = generate(context);

    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
    expect(validateSchedule(result.entries, context)).toEqual([]);
    for (const entry of result.entries) {
      expect(entry.periodId).toBe(PERIODS[0]!.id);
    }
  });
});

describe("API publica (index.ts)", () => {
  it("expoe generate, validateSchedule e validateMove", () => {
    expect(typeof publicApi.generate).toBe("function");
    expect(typeof publicApi.validateSchedule).toBe("function");
    expect(typeof publicApi.validateMove).toBe("function");
  });
});
