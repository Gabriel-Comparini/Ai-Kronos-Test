import { describe, expect, it } from "vitest";
import { buildPdfDocumentModel } from "./grid";
import { buildPdfFilename, generateSchedulePdf } from "./export-pdf";
import {
  FIX_COURSES,
  FIX_ENTRIES,
  FIX_GROUPS,
  FIX_PERIODS,
  FIX_SCHEDULE,
  FIX_TEACHERS,
} from "./__fixtures__/schedule";
import type { BuildPdfModelInput, PdfScope } from "./types";

function makeInput(scope: PdfScope, targetId: string | null): BuildPdfModelInput {
  return {
    scope,
    schedule: FIX_SCHEDULE,
    entries: FIX_ENTRIES,
    courses: FIX_COURSES,
    classGroups: FIX_GROUPS,
    periods: FIX_PERIODS,
    teachers: FIX_TEACHERS,
    targetId,
    emittedAt: new Date("2026-08-24T10:30:00"),
  };
}

const SCOPE_CASES: { scope: PdfScope; targetId: string | null }[] = [
  { scope: "course", targetId: "course-1" },
  { scope: "period", targetId: "period-1" },
  { scope: "teacher", targetId: "teacher-ana" },
  { scope: "full", targetId: null },
];

describe("generateSchedulePdf", () => {
  for (const { scope, targetId } of SCOPE_CASES) {
    it(`produz PDF valido (magic bytes %PDF) para escopo "${scope}"`, async () => {
      const model = buildPdfDocumentModel(makeInput(scope, targetId));
      const buffer = await generateSchedulePdf(model);

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.byteLength).toBeGreaterThan(800);
      expect(buffer.subarray(0, 4).toString("binary")).toBe("%PDF");
    });
  }

  it("renderiza documento mesmo sem aulas (estado vazio)", async () => {
    const model = buildPdfDocumentModel({
      ...makeInput("full", null),
      entries: [],
    });
    const buffer = await generateSchedulePdf(model);
    expect(buffer.subarray(0, 4).toString("binary")).toBe("%PDF");
  });

  it("gera buffers distintos para escopos diferentes", async () => {
    const full = await generateSchedulePdf(
      buildPdfDocumentModel(makeInput("full", null)),
    );
    const teacher = await generateSchedulePdf(
      buildPdfDocumentModel(makeInput("teacher", "teacher-bruno")),
    );
    expect(full.equals(teacher)).toBe(false);
  });
});

describe("buildPdfFilename", () => {
  it("sanitiza nome do horario para uso em header HTTP", () => {
    const filename = buildPdfFilename("course", "Horário Semanal/2026 *Etec*");
    expect(filename).toMatch(/^kronos-horario-course-[a-z0-9-]+\.pdf$/);
    expect(filename).not.toContain("/");
  });
});
