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
  teacherName: string;
  dayOfWeek: number;
  lessonNumber: number;
}
interface ScheduleDetail {
  id: string;
  version: number;
  entries: ScheduleEntry[];
}
interface Period {
  id: string;
  number: number;
  lessonsCount: number;
}
interface AvailabilitySlot {
  dayOfWeek: number;
  lessonNumber: number;
  status: string;
}

let scheduleId = "";

suiteAuthed("ajuste manual com validacao (validateMove)", () => {
  beforeAll(async () => {
    reseedDatabase();
    const result = await apiPost("/api/schedules/generate", { name: "Suite Ajuste Manual" });
    expect(result.status).toBe(201);
    expect(result.json<{ ok: boolean }>().ok).toBe(true);
    scheduleId = result.json<{ scheduleId?: string }>().scheduleId!;
  });

  afterAll(async () => {
    if (scheduleId) await apiDelete(`/api/schedules/${scheduleId}`);
  });

  test("movimento valido para slot livre -> 200 e grade atualizada", async () => {
    const entries = await loadEntries();
    const target = await findFreeAvailableSlot(entries);
    expect(target, "nenhum slot livre+disponivel para movimento valido").toBeDefined();

    const move = await apiPatch(`/api/schedules/${scheduleId}/entries/${target!.entry.id}`, {
      dayOfWeek: target!.dayOfWeek,
      lessonNumber: target!.lessonNumber,
    });
    expect(move.status).toBe(200);
    const updated = move.json<ScheduleEntry>();
    expect(updated.dayOfWeek).toBe(target!.dayOfWeek);
    expect(updated.lessonNumber).toBe(target!.lessonNumber);
    expect(updated.subjectName).toBe(target!.entry.subjectName);

    const persisted = await loadEntries();
    const storedEntry = persisted.find((entry) => entry.id === target!.entry.id);
    expect(storedEntry?.dayOfWeek).toBe(target!.dayOfWeek);
    expect(storedEntry?.lessonNumber).toBe(target!.lessonNumber);
  });

  test("movimento invalido (mesma turma no destino) -> 409 detalhado e grade intacta", async () => {
    const entries = await loadEntries();
    const pair = findSameGroupDifferentTeacherPair(entries);
    expect(pair, "nenhum par mesma turma/docentes distintos encontrado").toBeDefined();
    const [moved, occupying] = pair!;

    const result = await apiPatch(`/api/schedules/${scheduleId}/entries/${moved.id}`, {
      dayOfWeek: occupying.dayOfWeek,
      lessonNumber: occupying.lessonNumber,
    });
    expect(result.status).toBe(409);
    const envelope = expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    const conflicts = envelope.error.details.conflicts as Array<{
      kind: string;
      message: string;
      entityIds: string[];
      slot?: unknown;
    }>;
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts.some((conflict) => conflict.kind === "GROUP_DOUBLE_BOOKED")).toBe(true);
    for (const conflict of conflicts) {
      expect(conflict.message.length).toBeGreaterThan(10);
      expect(conflict.entityIds.length).toBeGreaterThan(0);
    }

    const after = await loadEntries();
    const unchanged = after.find((entry) => entry.id === moved.id);
    expect(unchanged?.dayOfWeek).toBe(moved.dayOfWeek);
    expect(unchanged?.lessonNumber).toBe(moved.lessonNumber);
  });

  test("corpo invalido (dayOfWeek=7) -> 400 VALIDATION_ERROR", async () => {
    const entries = await loadEntries();
    const entry = entries[0]!;
    const result = await apiPatch(`/api/schedules/${scheduleId}/entries/${entry.id}`, {
      dayOfWeek: 7,
      lessonNumber: 1,
    });
    expect(result.status).toBe(400);
    const envelope = expectErrorEnvelope(result.bodyText, 400, "VALIDATION_ERROR");
    expect(envelope.error.details.issues).toBeDefined();
  });
});

async function loadEntries(): Promise<ScheduleEntry[]> {
  const detail = await apiGet(`/api/schedules/${scheduleId}`);
  expect(detail.status).toBe(200);
  return detail.json<ScheduleDetail>().entries;
}

async function loadAvailability(teacherId: string): Promise<Set<string>> {
  const response = await apiGet(`/api/teachers/${teacherId}/availability`);
  expect(response.status).toBe(200);
  const slots = response.json<AvailabilitySlot[]>();
  return new Set(
    slots
      .filter((slot) => slot.status === "AVAILABLE")
      .map((slot) => `${slot.dayOfWeek}-${slot.lessonNumber}`),
  );
}

async function findFreeAvailableSlot(
  entries: ScheduleEntry[],
): Promise<{ entry: ScheduleEntry; dayOfWeek: number; lessonNumber: number } | undefined> {
  const periodsResponse = await apiGet("/api/periods");
  const lessonsByPeriod = new Map(
    periodsResponse.json<Period[]>().map((period) => [period.id, period.lessonsCount]),
  );

  const groupBusy = new Set(
    entries.map((entry) => `${entry.classGroupId}|${entry.dayOfWeek}-${entry.lessonNumber}`),
  );
  const teacherBusy = new Set(
    entries.map((entry) => `${entry.teacherId}|${entry.dayOfWeek}-${entry.lessonNumber}`),
  );
  const availabilityByTeacher = new Map<string, Set<string>>();
  for (const entry of entries) {
    if (!availabilityByTeacher.has(entry.teacherId)) {
      availabilityByTeacher.set(entry.teacherId, await loadAvailability(entry.teacherId));
    }
  }

  for (const entry of entries) {
    const availability = availabilityByTeacher.get(entry.teacherId)!;
    const maxLessons = lessonsByPeriod.get(entry.periodId) ?? 6;
    for (let day = 1; day <= 5; day += 1) {
      for (let lesson = 1; lesson <= maxLessons; lesson += 1) {
        if (day === entry.dayOfWeek && lesson === entry.lessonNumber) continue;
        const slotKey = `${day}-${lesson}`;
        if (!availability.has(slotKey)) continue;
        if (groupBusy.has(`${entry.classGroupId}|${slotKey}`)) continue;
        if (teacherBusy.has(`${entry.teacherId}|${slotKey}`)) continue;
        return { entry, dayOfWeek: day, lessonNumber: lesson };
      }
    }
  }
  return undefined;
}

function findSameGroupDifferentTeacherPair(
  entries: ScheduleEntry[],
): [ScheduleEntry, ScheduleEntry] | undefined {
  for (const moved of entries) {
    const occupying = entries.find(
      (candidate) =>
        candidate.id !== moved.id &&
        candidate.classGroupId === moved.classGroupId &&
        candidate.teacherId !== moved.teacherId,
    );
    if (occupying) return [moved, occupying];
  }
  return undefined;
}
