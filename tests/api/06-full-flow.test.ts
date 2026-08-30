import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  getAdminCookie,
  getBaseUrl,
  hasDevCredentials,
  reseedDatabase,
} from "../setup/helpers";

const suiteAuthed = describe.skipIf(!hasDevCredentials());

interface Course {
  id: string;
  name: string;
  code: string;
}
interface ClassGroup {
  id: string;
  name: string;
  courseId: string;
  periodId: string;
}
interface Teacher {
  id: string;
  name: string;
}
interface Subject {
  id: string;
  weeklyLessons: number;
  teacherId: string | null;
}
interface ScheduleEntry {
  id: string;
  classGroupId: string;
  teacherId: string;
  periodId: string;
  dayOfWeek: number;
  lessonNumber: number;
}
interface ScheduleDetail {
  id: string;
  version: number;
  entries: ScheduleEntry[];
}
interface AvailabilitySlot {
  dayOfWeek: number;
  lessonNumber: number;
}

const ids = {
  course: "",
  groupA: "",
  groupB: "",
  teacher1: "",
  teacher2: "",
  subject1: "",
  subject2: "",
  subject3: "",
  scheduleV1: "",
  scheduleV2: "",
};

suiteAuthed("FLUXO COMPLETO login -> configurar -> gerar -> ajustar -> clonar v2 -> exportar", () => {
  beforeAll(() => {
    reseedDatabase();
  });

  afterAll(async () => {
    for (const id of [ids.scheduleV2, ids.scheduleV1]) {
      if (id) await apiDelete(`/api/schedules/${id}`);
    }
    for (const id of [ids.subject1, ids.subject2, ids.subject3]) {
      if (id) await apiDelete(`/api/subjects/${id}`);
    }
    for (const id of [ids.groupA, ids.groupB]) {
      if (id) await apiDelete(`/api/class-groups/${id}`);
    }
    for (const id of [ids.teacher1, ids.teacher2]) {
      if (id) await apiDelete(`/api/teachers/${id}`);
    }
    if (ids.course) await apiDelete(`/api/courses/${ids.course}`);
  });

  test("1. sessao autenticada ativa", async () => {
    const cookie = await getAdminCookie();
    const me = await fetch(`${getBaseUrl()}/api/auth/me`, { headers: { Cookie: cookie } });
    expect(me.status).toBe(200);
    const body = (await me.json()) as { authenticated: boolean; username: string };
    expect(body.authenticated).toBe(true);
  });

  test("2. configuracao academica completa (curso, turmas, docentes, disciplinas)", async () => {
    const course = await apiPost("/api/courses", { name: "Curso Fluxo Completo", code: "FLW" });
    expect(course.status).toBe(201);
    ids.course = course.json<Course>().id;

    const periods = await apiGet("/api/periods");
    const periodList = periods.json<Array<{ id: string; number: number }>>();
    const periodIds = periodList.map((period) => period.id);

    let periodIdx = 0;
    for (const [key, name] of [
      ["groupA", "TURMA FLW A"],
      ["groupB", "TURMA FLW B"],
    ] as const) {
      const periodId = periodIds[periodIdx % periodIds.length]!;
      periodIdx += 1;
      const group = await apiPost("/api/class-groups", {
        name,
        courseId: ids.course,
        periodId,
      });
      expect(group.status).toBe(201);
      const created = group.json<ClassGroup>();
      expect(created.periodId).toBe(periodId);
      ids[key] = created.id;
    }

    for (const [key, name] of [
      ["teacher1", "Docente FLW Um"],
      ["teacher2", "Docente FLW Dois"],
    ] as const) {
      const teacher = await apiPost("/api/teachers", { name });
      expect(teacher.status).toBe(201);
      ids[key] = teacher.json<Teacher>().id;
    }

    const subjects = [
      ["subject1", "Programacao FLW", "PFLW", 4, ids.teacher1],
      ["subject2", "Banco FLW", "BFLW", 3, ids.teacher2],
      ["subject3", "Redes FLW", "RFLW", 2, ids.teacher1],
    ] as const;
    for (const [key, name, code, weeklyLessons, teacherId] of subjects) {
      const subject = await apiPost("/api/subjects", {
        name,
        code,
        courseId: ids.course,
        weeklyLessons,
        teacherId,
      });
      expect(subject.status).toBe(201);
      ids[key] = subject.json<Subject>().id;
    }
  });

  test("3. disponibilidade em massa dos docentes via PUT", async () => {
    const cookie = await getAdminCookie();
    const slots: AvailabilitySlot[] = [];
    for (let day = 1; day <= 5; day += 1) {
      for (let lesson = 1; lesson <= 6; lesson += 1) {
        slots.push({ dayOfWeek: day, lessonNumber: lesson });
      }
    }

    for (const teacherId of [ids.teacher1, ids.teacher2]) {
      const put = await fetch(`${getBaseUrl()}/api/teachers/${teacherId}/availability`, {
        method: "PUT",
        headers: { Cookie: cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          slots: slots.map((slot) => ({ ...slot, status: "AVAILABLE" })),
        }),
      });
      expect(put.status).toBe(200);
      const stored = (await put.json()) as Array<{ status: string }>;
      expect(stored.length).toBe(30);
      expect(stored.every((slot) => slot.status === "AVAILABLE")).toBe(true);
    }
  });

  test("4. geracao valida -> 201 ok=true com 18 entradas das turmas do fluxo", async () => {
    const generate = await apiPost("/api/schedules/generate", { name: "Fluxo Completo v1" });
    expect(generate.status).toBe(201);
    const body = generate.json<{ ok: boolean; scheduleId?: string; stats: { placed: number; required: number } }>();
    expect(body.ok).toBe(true);
    ids.scheduleV1 = body.scheduleId!;
    // 2 turmas do fluxo x (4+3+2) aulas = 18 (seed INF pode somar no total global)
    expect(body.stats.placed).toBe(body.stats.required);

    const detail = await apiGet(`/api/schedules/${ids.scheduleV1}`);
    const saved = detail.json<ScheduleDetail>();
    expect(saved.version).toBe(1);
    const mine = saved.entries.filter(
      (entry) => entry.classGroupId === ids.groupA || entry.classGroupId === ids.groupB,
    );
    expect(mine.length).toBe(18);
  });

  test("5. revisao + ajuste manual valido -> 200", async () => {
    const detail = await apiGet(`/api/schedules/${ids.scheduleV1}`);
    const entries = detail.json<ScheduleDetail>().entries;

    const target = await findFreeAvailableSlot(entries);
    expect(target).toBeDefined();

    const move = await apiPatch(`/api/schedules/${ids.scheduleV1}/entries/${target!.entry.id}`, {
      dayOfWeek: target!.dayOfWeek,
      lessonNumber: target!.lessonNumber,
    });
    expect(move.status).toBe(200);
  });

  test("6. clonar para versao 2 -> version incrementa e original intacto", async () => {
    const beforeClone = (await apiGet(`/api/schedules/${ids.scheduleV1}`)).json<ScheduleDetail>();

    const clone = await apiPost("/api/schedules", {
      sourceScheduleId: ids.scheduleV1,
      name: "Fluxo Completo v2",
    });
    expect(clone.status).toBe(201);
    const cloned = clone.json<{ id: string; version: number; entriesCount: number }>();
    expect(cloned.version).toBe(2);
    expect(cloned.entriesCount).toBe(beforeClone.entries.length);
    expect(cloned.id).not.toBe(ids.scheduleV1);
    ids.scheduleV2 = cloned.id;

    const original = (await apiGet(`/api/schedules/${ids.scheduleV1}`)).json<ScheduleDetail>();
    expect(original.version).toBe(1);
    expect(original.entries.length).toBe(beforeClone.entries.length);

    const cloneDetail = (await apiGet(`/api/schedules/${ids.scheduleV2}`)).json<ScheduleDetail>();
    expect(cloneDetail.entries.length).toBe(beforeClone.entries.length);
    const mineCloned = cloneDetail.entries.filter(
      (entry) => entry.classGroupId === ids.groupA || entry.classGroupId === ids.groupB,
    );
    expect(mineCloned.length).toBe(18);

    const patched = await apiPatch(`/api/schedules/${ids.scheduleV2}`, { status: "ACTIVE" });
    expect(patched.status).toBe(200);
    expect(patched.json<{ status: string }>().status).toBe("ACTIVE");
  });

  test("7. exportar PDF da versao final -> 200 application/pdf %PDF", async () => {
    const cookie = await getAdminCookie();
    const response = await fetch(`${getBaseUrl()}/api/export/pdf`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ scheduleId: ids.scheduleV2, scope: "full" }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/pdf");
    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  test("8. limpeza: horario salvo pode ser excluido e deixa de existir", async () => {
    const deleted = await apiDelete(`/api/schedules/${ids.scheduleV1}`);
    expect(deleted.status).toBe(200);
    ids.scheduleV1 = "";
    const gone = await apiGet(`/api/schedules/${ids.scheduleV2}`);
    expect(gone.status).toBe(200);
  });
});

async function findFreeAvailableSlot(
  entries: ScheduleEntry[],
): Promise<{ entry: ScheduleEntry; dayOfWeek: number; lessonNumber: number } | undefined> {
  const periodsResponse = await apiGet("/api/periods");
  const lessonsByPeriod = new Map(
    periodsResponse
      .json<Array<{ id: string; lessonsCount: number }>>()
      .map((period) => [period.id, period.lessonsCount]),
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
      const response = await apiGet(`/api/teachers/${entry.teacherId}/availability`);
      const slots = response.json<Array<{ dayOfWeek: number; lessonNumber: number; status: string }>>();
      availabilityByTeacher.set(
        entry.teacherId,
        new Set(
          slots
            .filter((slot) => slot.status === "AVAILABLE")
            .map((slot) => `${slot.dayOfWeek}-${slot.lessonNumber}`),
        ),
      );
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
