import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../../lib/errors";
import {
  FIX_COURSES,
  FIX_ENTRIES,
  FIX_ENTRY_ROWS,
  FIX_GROUPS,
  FIX_PERIODS,
  FIX_SCHEDULE,
  FIX_TEACHERS,
  toDbRow,
} from "../../../../lib/pdf/__fixtures__/schedule";

const sessionMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

const dbMocks = vi.hoisted(() => ({
  scheduleFindUnique: vi.fn(),
  entryFindMany: vi.fn(),
  courseFindMany: vi.fn(),
  classGroupFindMany: vi.fn(),
  periodFindMany: vi.fn(),
  teacherFindMany: vi.fn(),
}));

vi.mock("../../../../lib/session", () => ({
  SESSION_COOKIE_NAME: "kronos_session",
  getSession: sessionMocks.getSession,
}));

vi.mock("../../../../lib/db", () => ({
  db: {
    schedule: { findUnique: dbMocks.scheduleFindUnique },
    scheduleEntry: { findMany: dbMocks.entryFindMany },
    course: { findMany: dbMocks.courseFindMany },
    classGroup: { findMany: dbMocks.classGroupFindMany },
    period: { findMany: dbMocks.periodFindMany },
    teacher: { findMany: dbMocks.teacherFindMany },
  },
}));

import { POST } from "./route";

const ROUTE_URL = "http://localhost:3000/api/export/pdf";

function makeRequest(body: unknown): Request {
  return new Request(ROUTE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function login() {
  sessionMocks.getSession.mockResolvedValue({
    isLoggedIn: true,
    username: "admin",
  });
}

function logout() {
  sessionMocks.getSession.mockResolvedValue({
    isLoggedIn: false,
    username: "",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  dbMocks.scheduleFindUnique.mockResolvedValue(FIX_SCHEDULE);
  dbMocks.entryFindMany.mockResolvedValue(FIX_ENTRY_ROWS);
  dbMocks.courseFindMany.mockResolvedValue(FIX_COURSES);
  dbMocks.classGroupFindMany.mockResolvedValue(FIX_GROUPS);
  dbMocks.periodFindMany.mockResolvedValue(FIX_PERIODS);
  dbMocks.teacherFindMany.mockResolvedValue(FIX_TEACHERS);
});

describe("POST /api/export/pdf - autenticacao", () => {
  it("retorna 401 com envelope AUTH_ERROR quando nao ha sessao", async () => {
    logout();
    const response = await POST(
      makeRequest({ scheduleId: FIX_SCHEDULE.id, scope: "full" }),
    );

    expect(response.status).toBe(401);
    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("AUTH_ERROR");
    expect(dbMocks.scheduleFindUnique).not.toHaveBeenCalled();
  });
});

describe("POST /api/export/pdf - validacao", () => {
  it("retorna 400 para corpo JSON invalido", async () => {
    login();
    const request = new Request(ROUTE_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "isto nao e json",
    });
    const response = await POST(request);

    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error: { code: string } };
    expect(payload.error.code).toBe("VALIDATION_ERROR");
  });

  it("retorna 400 para scope fora do contrato", async () => {
    login();
    const response = await POST(
      makeRequest({ scheduleId: FIX_SCHEDULE.id, scope: "turma" }),
    );

    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error: { code: string } };
    expect(payload.error.code).toBe("VALIDATION_ERROR");
  });

  it("retorna 400 quando escopo course vem sem targetId", async () => {
    login();
    const response = await POST(
      makeRequest({ scheduleId: FIX_SCHEDULE.id, scope: "course" }),
    );

    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error: { message: string } };
    expect(payload.error.message).toContain("targetId");
  });

  it("retorna 404 quando o horario nao existe", async () => {
    login();
    dbMocks.scheduleFindUnique.mockResolvedValue(null);
    const response = await POST(makeRequest({ scheduleId: "sch-x", scope: "full" }));

    expect(response.status).toBe(404);
    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("VALIDATION_ERROR");
    expect(payload.error.message).toContain("Horario nao encontrado");
  });
});

describe("POST /api/export/pdf - geracao nos 4 escopos", () => {
  const CASES = [
    { label: "course", body: { scheduleId: FIX_SCHEDULE.id, scope: "course", targetId: "course-1" } },
    { label: "period", body: { scheduleId: FIX_SCHEDULE.id, scope: "period", targetId: "period-1" } },
    { label: "teacher", body: { scheduleId: FIX_SCHEDULE.id, scope: "teacher", targetId: "teacher-ana" } },
    { label: "full", body: { scheduleId: FIX_SCHEDULE.id, scope: "full" } },
  ] as const;

  for (const testCase of CASES) {
    it(`retorna stream application/pdf com %PDF para escopo "${testCase.label}"`, async () => {
      login();
      const response = await POST(makeRequest(testCase.body));

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/pdf");
      expect(response.headers.get("content-disposition")).toContain(
        `kronos-horario-${testCase.label}`,
      );
      expect(response.headers.get("cache-control")).toBe("no-store");

      const bytes = Buffer.from(await response.arrayBuffer());
      expect(bytes.byteLength).toBeGreaterThan(800);
      expect(bytes.subarray(0, 4).toString("binary")).toBe("%PDF");
    });
  }

  it("propaga entradas reais do banco para o gerador", async () => {
    login();
    await POST(makeRequest(CASES[0]!.body));
    expect(dbMocks.entryFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { scheduleId: FIX_SCHEDULE.id } }),
    );
  });
});

describe("POST /api/export/pdf - erros de sistema", () => {
  it("retorna envelope SYSTEM_ERROR 500 sem vazar stack em falha inesperada", async () => {
    login();
    dbMocks.scheduleFindUnique.mockRejectedValue(new Error("boom interno"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(makeRequest({ scheduleId: FIX_SCHEDULE.id, scope: "full" }));

    expect(response.status).toBe(500);
    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("SYSTEM_ERROR");
    expect(payload.error.message).not.toContain("boom");
    expect(JSON.stringify(payload)).not.toContain("stack");

    errorSpy.mockRestore();
  });
});

describe("integridade dos fixtures da rota", () => {
  it("linhas de banco simuladas correspondem aos DTOs", () => {
    expect(toDbRow(FIX_ENTRIES[0]!)).toEqual(FIX_ENTRY_ROWS[0]);
    expect(ApiError).toBeTruthy();
  });
});
