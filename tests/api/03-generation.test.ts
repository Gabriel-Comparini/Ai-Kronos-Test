import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  expectErrorEnvelope,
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
  subjectName: string;
  dayOfWeek: number;
  lessonNumber: number;
}
interface ScheduleDetail {
  id: string;
  name: string;
  status: string;
  version: number;
  entries: ScheduleEntry[];
}
interface GenerateResponse {
  ok: boolean;
  scheduleId?: string;
  name?: string;
  entries: Array<ScheduleEntry & { id: string }>;
  conflicts: Array<{ kind: string; message: string; entityIds: string[]; slot?: unknown }>;
  stats: { placed: number; required: number; teachersUsed: number };
}
interface ConflictItemLike {
  kind: string;
  message: string;
  entityIds: string[];
}

let generatedScheduleId = "";
const qaIds = { teacherId: "", subjectNoTeacher: "", subjectNoAvailability: "" };

afterAll(async () => {
  if (!hasDevCredentials()) return;
  for (const id of [qaIds.subjectNoAvailability, qaIds.subjectNoTeacher]) {
    if (id) await apiDelete(`/api/subjects/${id}`);
  }
  if (qaIds.teacherId) await apiDelete(`/api/teachers/${qaIds.teacherId}`);
  if (generatedScheduleId) await apiDelete(`/api/schedules/${generatedScheduleId}`);
});

suiteAuthed("geracao de horarios", () => {
  beforeAll(() => {
    reseedDatabase();
  });

  describe("geracao valida sobre o seed", () => {
  test("POST /api/schedules/generate -> 201, ok=true, grade completa persistida", async () => {
    const result = await apiPost("/api/schedules/generate", { name: "Suite Gerado Onda 3" });
    expect(result.status).toBe(201);
    const body = result.json<GenerateResponse>();

    expect(body.ok).toBe(true);
    expect(body.conflicts).toEqual([]);
    expect(body.scheduleId).toBeTruthy();
    generatedScheduleId = body.scheduleId!;

    // Seed: 2 turmas x 6 disciplinas (5+4+3+4+3+2 = 21 aulas cada) = 42 entradas
    expect(body.stats.required).toBe(42);
    expect(body.entries.length).toBe(42);
    expect(body.stats.placed).toBe(42);

    const detail = await apiGet(`/api/schedules/${generatedScheduleId}`);
    expect(detail.status).toBe(200);
    const saved = detail.json<ScheduleDetail>();
    expect(saved.version).toBe(1);
    expect(saved.entries.length).toBe(42);
  });

  test("feature periodo: cada turma e alocada INTEGRALMENTE no periodo do seu periodId", async () => {
    const detail = await apiGet(`/api/schedules/${generatedScheduleId}`);
    const entries = detail.json<ScheduleDetail>().entries;

    const groups = await apiGet("/api/class-groups");
    const groupPeriod = new Map(
      groups
        .json<Array<{ id: string; periodId: string }>>()
        .map((group) => [group.id, group.periodId]),
    );
    const periods = await apiGet("/api/periods");
    const lessonsByPeriod = new Map(
      periods
        .json<Array<{ id: string; lessonsCount: number }>>()
        .map((period) => [period.id, period.lessonsCount]),
    );

    for (const entry of entries) {
      const expectedPeriod = groupPeriod.get(entry.classGroupId);
      expect(entry.periodId).toBe(expectedPeriod);
      const maxLesson = lessonsByPeriod.get(entry.periodId) ?? 6;
      expect(entry.lessonNumber).toBeGreaterThanOrEqual(1);
      expect(entry.lessonNumber).toBeLessThanOrEqual(maxLesson);
    }
  });
});

describe("ajuste bloqueado pelo validateMove (409 detalhado)", () => {
  test("professor duplicado -> 409 com TEACHER_DOUBLE_BOOKED e entrada nao alterada", async () => {
    const detail = await apiGet(`/api/schedules/${generatedScheduleId}`);
    const entries = detail.json<ScheduleDetail>().entries;

    const pair = findCrossGroupSameTeacherPair(entries);
    expect(pair, "nenhum par turma-distinta/mesmo-docente encontrado na grade gerada").toBeDefined();
    const [moved, occupying] = pair!;

    const result = await apiPatch(
      `/api/schedules/${generatedScheduleId}/entries/${moved.id}`,
      { dayOfWeek: occupying.dayOfWeek, lessonNumber: occupying.lessonNumber },
    );
    expect(result.status).toBe(409);
    const envelope = expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    const conflicts = envelope.error.details.conflicts as ConflictItemLike[];
    expect(Array.isArray(conflicts)).toBe(true);
    expect(conflicts.some((conflict) => conflict.kind === "TEACHER_DOUBLE_BOOKED")).toBe(true);

    const after = await apiGet(`/api/schedules/${generatedScheduleId}`);
    const unchanged = after
      .json<ScheduleDetail>()
      .entries.find((entry) => entry.id === moved.id);
    expect(unchanged?.dayOfWeek).toBe(moved.dayOfWeek);
    expect(unchanged?.lessonNumber).toBe(moved.lessonNumber);
  });

  test("turma duplicada -> 409 com GROUP_DOUBLE_BOOKED", async () => {
    const detail = await apiGet(`/api/schedules/${generatedScheduleId}`);
    const entries = detail.json<ScheduleDetail>().entries;

    const pair = findSameGroupDifferentTeacherPair(entries);
    expect(pair, "nenhum par mesma-turma/docente-distinto encontrado").toBeDefined();
    const [moved, occupying] = pair!;

    const result = await apiPatch(
      `/api/schedules/${generatedScheduleId}/entries/${moved.id}`,
      { dayOfWeek: occupying.dayOfWeek, lessonNumber: occupying.lessonNumber },
    );
    expect(result.status).toBe(409);
    const envelope = expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    const conflicts = envelope.error.details.conflicts as ConflictItemLike[];
    expect(conflicts.some((conflict) => conflict.kind === "GROUP_DOUBLE_BOOKED")).toBe(true);
    expect(conflicts[0]?.message.length ?? 0).toBeGreaterThan(10);
    expect(conflicts[0]?.entityIds.length ?? 0).toBeGreaterThan(0);
  });

  test("docente sem registro de disponibilidade (sabado) -> 409 com TEACHER_UNAVAILABLE", async () => {
    const detail = await apiGet(`/api/schedules/${generatedScheduleId}`);
    const entries = detail.json<ScheduleDetail>().entries;
    const moved = entries[0]!;
    const before = { dayOfWeek: moved.dayOfWeek, lessonNumber: moved.lessonNumber };

    const result = await apiPatch(
      `/api/schedules/${generatedScheduleId}/entries/${moved.id}`,
      { dayOfWeek: 6, lessonNumber: 1 },
    );
    expect(result.status).toBe(409);
    const envelope = expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    const conflicts = envelope.error.details.conflicts as ConflictItemLike[];
    expect(conflicts.some((conflict) => conflict.kind === "TEACHER_UNAVAILABLE")).toBe(true);

    const after = await apiGet(`/api/schedules/${generatedScheduleId}`);
    const unchanged = after.json<ScheduleDetail>().entries.find((entry) => entry.id === moved.id);
    expect(unchanged?.dayOfWeek).toBe(before.dayOfWeek);
    expect(unchanged?.lessonNumber).toBe(before.lessonNumber);
  });

  test("entrada inexistente -> 404", async () => {
    const result = await apiPatch(`/api/schedules/${generatedScheduleId}/entries/entrada-fantasma`, {
      dayOfWeek: 1,
      lessonNumber: 1,
    });
    expect(result.status).toBe(404);
    expectErrorEnvelope(result.bodyText, 404, "VALIDATION_ERROR");
  });
});

describe("carga incompleta detectada na geracao", () => {
  test("disciplina sem docente + docente sem disponibilidade -> 200 com ok=false e SUBJECT_INCOMPLETE, nada persistido", async () => {
    const listBefore = await apiGet("/api/schedules");
    const countBefore = listBefore.json<Array<{ id: string }>>().length;

    const teacher = await apiPost("/api/teachers", { name: "QA Docente Sem Disponibilidade" });
    expect(teacher.status).toBe(201);
    qaIds.teacherId = teacher.json<{ id: string }>().id;

    const subjectA = await apiPost("/api/subjects", {
      name: "QA Disciplina Sem Docente",
      code: "QSD",
      courseId: await getInfCourseId(),
      weeklyLessons: 2,
    });
    expect(subjectA.status).toBe(201);
    qaIds.subjectNoTeacher = subjectA.json<{ id: string }>().id;

    const subjectB = await apiPost("/api/subjects", {
      name: "QA Disciplina Sem Disponibilidade",
      code: "QSI",
      courseId: await getInfCourseId(),
      weeklyLessons: 3,
      teacherId: qaIds.teacherId,
    });
    expect(subjectB.status).toBe(201);
    qaIds.subjectNoAvailability = subjectB.json<{ id: string }>().id;

    const result = await apiPost("/api/schedules/generate", { name: "Suite Incompleta" });
    expect(result.status).toBe(200);
    const body = result.json<GenerateResponse>();

    expect(body.ok).toBe(false);
    expect(body.scheduleId).toBeUndefined();
    expect(body.conflicts.length).toBeGreaterThan(0);

    const kinds = body.conflicts.map((conflict) => conflict.kind);
    expect(kinds).toContain("SUBJECT_INCOMPLETE");
    expect(body.conflicts.some((conflict) => conflict.message.includes("nao possui docente vinculado"))).toBe(true);
    expect(body.conflicts.some((conflict) => conflict.message.includes("Nao foi possivel alocar"))).toBe(true);
    expect(body.stats.placed).toBeLessThan(body.stats.required);

    const listAfter = await apiGet("/api/schedules");
    expect(listAfter.json<Array<{ id: string }>>().length).toBe(countBefore);
  });
});
});

function findCrossGroupSameTeacherPair(entries: ScheduleEntry[]): [ScheduleEntry, ScheduleEntry] | undefined {
  for (const moved of entries) {
    const occupying = entries.find(
      (entry) =>
        entry.id !== moved.id &&
        entry.teacherId === moved.teacherId &&
        entry.classGroupId !== moved.classGroupId,
    );
    if (occupying) return [moved, occupying];
  }
  return undefined;
}

function findSameGroupDifferentTeacherPair(entries: ScheduleEntry[]): [ScheduleEntry, ScheduleEntry] | undefined {
  for (const moved of entries) {
    const occupying = entries.find(
      (entry) =>
        entry.id !== moved.id &&
        entry.classGroupId === moved.classGroupId &&
        entry.dayOfWeek === moved.dayOfWeek &&
        Math.abs(entry.lessonNumber - moved.lessonNumber) <= 1 &&
        entry.teacherId !== moved.teacherId,
    );
    if (occupying) return [moved, occupying];
  }
  return undefined;
}

let infCourseIdCache = "";
async function getInfCourseId(): Promise<string> {
  if (infCourseIdCache) return infCourseIdCache;
  const courses = await apiGet("/api/courses");
  const found = courses
    .json<Array<{ id: string; code: string }>>()
    .find((course) => course.code === "INF");
  expect(found, "curso INF do seed nao encontrado").toBeDefined();
  infCourseIdCache = found!.id;
  return infCourseIdCache;
}
