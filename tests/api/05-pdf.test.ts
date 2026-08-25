import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  api,
  apiDelete,
  apiGet,
  apiPost,
  getAdminCookie,
  getBaseUrl,
  hasDevCredentials,
  reseedDatabase,
} from "../setup/helpers";

const suiteAuthed = describe.skipIf(!hasDevCredentials());

interface ScheduleEntry {
  id: string;
  classGroupId: string;
  subjectId: string;
  teacherId: string;
  periodId: string;
}
interface GenerateResponse {
  ok: boolean;
  scheduleId?: string;
}

let scheduleId = "";
let courseId = "";
let periodId = "";
let teacherId = "";

suiteAuthed("POST /api/export/pdf (4 escopos)", () => {
  beforeAll(async () => {
    reseedDatabase();
    const generate = await apiPost("/api/schedules/generate", { name: "Suite PDF" });
    expect(generate.status).toBe(201);
    const body = generate.json<GenerateResponse>();
    expect(body.ok).toBe(true);
    scheduleId = body.scheduleId!;

    const detail = await apiGet(`/api/schedules/${scheduleId}`);
    const entries = detail.json<{ entries: ScheduleEntry[] }>().entries;
    expect(entries.length).toBeGreaterThan(0);

    const courses = await apiGet("/api/courses");
    courseId = courses
      .json<Array<{ id: string; code: string }>>()
      .find((course) => course.code === "INF")!.id;
    periodId = entries[0]!.periodId;
    teacherId = entries[0]!.teacherId;
  });

  afterAll(async () => {
    if (scheduleId) await apiDelete(`/api/schedules/${scheduleId}`);
  });

  test("escopo full -> 200 application/pdf com %PDF", async () => {
    await expectPdf({ scheduleId, scope: "full" });
  });

  test("escopo course -> 200 application/pdf com %PDF", async () => {
    await expectPdf({ scheduleId, scope: "course", targetId: courseId });
  });

  test("escopo period -> 200 application/pdf com %PDF", async () => {
    await expectPdf({ scheduleId, scope: "period", targetId: periodId });
  });

  test("escopo teacher -> 200 application/pdf com %PDF", async () => {
    await expectPdf({ scheduleId, scope: "teacher", targetId: teacherId });
  });

  test("scope=course sem targetId -> 400 VALIDATION_ERROR", async () => {
    const result = await apiPost("/api/export/pdf", { scheduleId, scope: "course" });
    expect(result.status).toBe(400);
    expect(JSON.parse(result.bodyText)).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });

  test("scheduleId inexistente -> 404", async () => {
    const result = await apiPost("/api/export/pdf", {
      scheduleId: "horario-fantasma-000",
      scope: "full",
    });
    expect(result.status).toBe(404);
  });
});

describe("POST /api/export/pdf sem sessao", () => {
  test("401 AUTH_ERROR", async () => {
    const result = await api("/api/export/pdf", {
      method: "POST",
      body: { scheduleId: "qualquer", scope: "full" },
    });
    expect(result.status).toBe(401);
    expect(JSON.parse(result.bodyText)).toMatchObject({
      error: { code: "AUTH_ERROR" },
    });
  });
});

async function expectPdf(payload: Record<string, unknown>): Promise<void> {
  const cookie = await getAdminCookie();
  const response = await fetch(`${getBaseUrl()}/api/export/pdf`, {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/pdf");
  expect(response.headers.get("content-disposition")).toContain("inline");
  const buffer = Buffer.from(await response.arrayBuffer());
  expect(buffer.length).toBeGreaterThan(1000);
  expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
}
