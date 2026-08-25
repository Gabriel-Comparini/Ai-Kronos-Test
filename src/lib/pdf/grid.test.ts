import { describe, expect, it } from "vitest";
import { ApiError } from "../errors";
import type { DayOfWeek } from "../kronos/types";
import {
  buildPdfDocumentModel,
  pdfCellKey,
  resolvePdfDays,
} from "./grid";
import {
  FIX_COURSES,
  FIX_ENTRIES,
  FIX_GROUPS,
  FIX_PERIODS,
  FIX_SCHEDULE,
  FIX_TEACHERS,
} from "./__fixtures__/schedule";
import type { BuildPdfModelInput } from "./types";

function makeInput(overrides: Partial<BuildPdfModelInput> = {}): BuildPdfModelInput {
  return {
    scope: "full",
    schedule: FIX_SCHEDULE,
    entries: FIX_ENTRIES,
    courses: FIX_COURSES,
    classGroups: FIX_GROUPS,
    periods: FIX_PERIODS,
    teachers: FIX_TEACHERS,
    targetId: null,
    emittedAt: new Date("2026-08-24T10:30:00"),
    ...overrides,
  };
}

describe("resolvePdfDays", () => {
  it("retorna segunda a sexta por padrao", () => {
    const days = resolvePdfDays([{ dayOfWeek: 3 as DayOfWeek }]);
    expect(days).toEqual([1, 2, 3, 4, 5]);
  });

  it("inclui sabado quando existe aula no dia 6", () => {
    const days = resolvePdfDays([
      { dayOfWeek: 1 as DayOfWeek },
      { dayOfWeek: 6 as DayOfWeek },
    ]);
    expect(days).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("buildPdfDocumentModel - escopo full", () => {
  const model = buildPdfDocumentModel(makeInput());

  it("rotula como grade geral e mantem todas as turmas/periodos", () => {
    expect(model.targetLabel).toBe("Grade geral de horários");
    expect(model.tables).toHaveLength(4);
  });

  it("ordena tabelas por turma e periodo", () => {
    expect(model.tables.map((t) => `${t.title}#${t.periodNumber}`)).toEqual([
      "Turma INF 1A#1",
      "Turma INF 1A#2",
      "Turma INF 2A#1",
      "Turma INF 2A#2",
    ]);
  });

  it("inclui sabado pois existe aula no dia 6", () => {
    expect(model.days).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("monta celulas com disciplina e docente", () => {
    const table = model.tables[0]!;
    const cell = table.cells[pdfCellKey(1, 1)]!;
    expect(cell.subjectName).toBe("Programação");
    expect(cell.detail).toBe("Ana Souza");
  });
});

describe("buildPdfDocumentModel - escopo course", () => {
  it("aceita courseId e rotula com nome e codigo", () => {
    const model = buildPdfDocumentModel(makeInput({ scope: "course", targetId: "course-1" }));
    expect(model.targetLabel).toBe("Curso Informática (INF)");
    expect(model.tables).toHaveLength(4);
  });

  it("aceita classGroupId e filtra uma unica turma", () => {
    const model = buildPdfDocumentModel(makeInput({ scope: "course", targetId: "group-2" }));
    expect(model.targetLabel).toBe("Turma INF 2A");
    expect(model.tables.map((t) => t.title)).toEqual(["Turma INF 2A", "Turma INF 2A"]);
  });

  it("exige targetId", () => {
    try {
      buildPdfDocumentModel(makeInput({ scope: "course", targetId: null }));
      throw new Error("deveria ter lancado");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      if (err instanceof ApiError) {
        expect(err.status).toBe(400);
        expect(err.message).toContain("targetId");
      }
    }
  });
});

describe("buildPdfDocumentModel - escopo period", () => {
  const model = buildPdfDocumentModel(makeInput({ scope: "period", targetId: "period-1" }));

  it("filtra apenas entradas do periodo alvo", () => {
    expect(model.targetLabel).toBe("Período 1 - Matutino");
    expect(model.tables.map((t) => t.periodNumber)).toEqual([1, 1]);
    const totalCells = model.tables.reduce(
      (acc, table) => acc + Object.keys(table.cells).length,
      0,
    );
    expect(totalCells).toBe(4);
  });

  it("usa lessonsCount do periodo como numero de colunas", () => {
    for (const table of model.tables) {
      expect(table.lessonsCount).toBe(6);
    }
  });

  it("falha com 404 para periodo inexistente", () => {
    try {
      buildPdfDocumentModel(makeInput({ scope: "period", targetId: "period-x" }));
      throw new Error("deveria ter lancado");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      if (err instanceof ApiError) {
        expect(err.status).toBe(404);
        expect(err.message).toContain("nao encontrado(a)");
      }
    }
  });
});

describe("buildPdfDocumentModel - escopo teacher", () => {
  const model = buildPdfDocumentModel(
    makeInput({ scope: "teacher", targetId: "teacher-ana" }),
  );

  it("filtra apenas aulas da docente", () => {
    expect(model.targetLabel).toBe("Docente Ana Souza");
    const totalCells = model.tables.reduce(
      (acc, table) => acc + Object.keys(table.cells).length,
      0,
    );
    expect(totalCells).toBe(2);
  });

  it("nao repete o nome da docente dentro das celulas", () => {
    for (const table of model.tables) {
      for (const cell of Object.values(table.cells)) {
        expect(cell.detail).toBe("");
        expect(cell.subjectName.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("buildPdfDocumentModel - casos gerais", () => {
  it("formata label do horario com versao", () => {
    const model = buildPdfDocumentModel(makeInput());
    expect(model.scheduleLabel).toBe('"Horário Semanal 2026" (ACTIVE - v2)');
  });

  it("produz modelo sem tabelas quando nao ha aulas", () => {
    const model = buildPdfDocumentModel(makeInput({ entries: [] }));
    expect(model.tables).toEqual([]);
  });
});
