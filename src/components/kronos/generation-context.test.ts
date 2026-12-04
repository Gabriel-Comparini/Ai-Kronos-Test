import { describe, expect, it } from "vitest";
import { baseContext } from "@/lib/scheduler/fixtures";
import { precheckContext } from "./generation-context";

describe("precheckContext", () => {
  it("retorna vazio para o contexto valido de exemplo", () => {
    const conflicts = precheckContext(baseContext());
    expect(conflicts).toEqual([]);
  });

  it("aponta erro quando nao ha periodos ou turmas cadastradas", () => {
    const ctx = baseContext();
    ctx.periods = [];
    ctx.classGroups = [];

    const conflicts = precheckContext(ctx);
    expect(conflicts.some((c) => c.kind === "PERIOD_VIOLATION")).toBe(true);
    expect(conflicts.some((c) => c.kind === "SUBJECT_INCOMPLETE")).toBe(true);
  });

  it("detecta turma com periodId inexistente", () => {
    const ctx = baseContext();
    ctx.classGroups = [{ ...ctx.classGroups[0]!, periodId: "inexistente" }];

    const conflicts = precheckContext(ctx);
    expect(conflicts.some((c) => c.kind === "PERIOD_VIOLATION")).toBe(true);
  });
});
