import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  authed,
  expectErrorEnvelope,
  hasDevCredentials,
  reseedDatabase,
} from "../setup/helpers";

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
  period?: { id: string; number: number; name: string } | null;
}
interface Subject {
  id: string;
  name: string;
  code: string;
  courseId: string;
  weeklyLessons: number;
  teacherId: string | null;
}
interface Teacher {
  id: string;
  name: string;
  email: string | null;
}
interface Period {
  id: string;
  number: number;
  name: string;
  lessonsCount: number;
}

const createdIds = {
  subjectId: "",
  groupId: "",
  extraGroupId: "",
  extraSubjectId: "",
  teacherId: "",
  teacher2Id: "",
  courseId: "",
};

const suiteAuthed = describe.skipIf(!hasDevCredentials());

suiteAuthed("CRUD basico das entidades", () => {
  beforeAll(() => {
    reseedDatabase();
  });

  afterAll(async () => {
    const deletions = [
      `/api/subjects/${createdIds.subjectId}`,
      `/api/subjects/${createdIds.extraSubjectId}`,
      `/api/class-groups/${createdIds.groupId}`,
      `/api/class-groups/${createdIds.extraGroupId}`,
      `/api/teachers/${createdIds.teacherId}`,
      `/api/teachers/${createdIds.teacher2Id}`,
      `/api/courses/${createdIds.courseId}`,
    ];
    for (const pathname of deletions) {
      if (!pathname.endsWith("/")) await apiDelete(pathname);
    }
  });

  describe("cursos", () => {
    test("POST sem campos obrigatorios -> 400 VALIDATION_ERROR com issues", async () => {
      const result = await apiPost("/api/courses", {});
      expect(result.status).toBe(400);
      const envelope = expectErrorEnvelope(result.bodyText, 400, "VALIDATION_ERROR");
      expect(envelope.error.details.issues).toBeDefined();
    });

    test("POST cria curso (201) e normaliza code para maiusculas", async () => {
      const result = await apiPost("/api/courses", { name: "Curso QA Integracao", code: "cqai" });
      expect(result.status).toBe(201);
      const course = result.json<Course>();
      expect(course.id.length).toBeGreaterThan(0);
      expect(course.code).toBe("CQAI");
      createdIds.courseId = course.id;
    });

    test("POST codigo duplicado -> 409 CONFLICT", async () => {
      const result = await apiPost("/api/courses", { name: "Outro", code: "CQAI" });
      expect(result.status).toBe(409);
      expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    });

    test("GET lista contem o curso criado com contadores zerados", async () => {
      const result = await apiGet("/api/courses");
      expect(result.status).toBe(200);
      const courses = result.json<
        Array<Course & { classGroupsCount: number; subjectsCount: number }>
      >();
      const found = courses.find((course) => course.id === createdIds.courseId);
      expect(found).toBeDefined();
      expect(found?.classGroupsCount).toBe(0);
    });

    test("GET por id retorna o curso; id desconhecido -> 404", async () => {
      const found = await apiGet(`/api/courses/${createdIds.courseId}`);
      expect(found.status).toBe(200);
      expect(found.json<Course>().code).toBe("CQAI");

      const missing = await apiGet("/api/courses/curso-inexistente-000");
      expect(missing.status).toBe(404);
      const envelope = expectErrorEnvelope(missing.bodyText, 404, "VALIDATION_ERROR");
      expect(envelope.error.details.resource).toBe("Curso");
    });

    test("PATCH atualiza nome", async () => {
      const result = await apiPatch(`/api/courses/${createdIds.courseId}`, {
        name: "Curso QA Integracao v2",
      });
      expect(result.status).toBe(200);
      expect(result.json<Course>().name).toBe("Curso QA Integracao v2");
    });
  });

  describe("turmas", () => {
    test("POST sem periodId (obrigatorio na feature turma->periodo) -> 400 VALIDATION_ERROR", async () => {
      const result = await apiPost("/api/class-groups", {
        name: "TURMA SEM PERIODO",
        courseId: createdIds.courseId,
      });
      expect(result.status).toBe(400);
      const envelope = expectErrorEnvelope(result.bodyText, 400, "VALIDATION_ERROR");
      expect(envelope.error.details.issues).toBeDefined();
    });

    test("POST cria turma vinculada ao curso e ao periodo", async () => {
      const periods = await apiGet("/api/periods");
      const period = periods.json<Period[]>()[0]!;

      const result = await apiPost("/api/class-groups", {
        name: "TURMA QA 1",
        courseId: createdIds.courseId,
        periodId: period.id,
      });
      expect(result.status).toBe(201);
      const group = result.json<ClassGroup>();
      expect(group.courseId).toBe(createdIds.courseId);
      expect(group.periodId).toBe(period.id);
      createdIds.groupId = group.id;

      const extra = await apiPost("/api/class-groups", {
        name: "TURMA QA 2",
        courseId: createdIds.courseId,
        periodId: period.id,
      });
      expect(extra.status).toBe(201);
      createdIds.extraGroupId = extra.json<ClassGroup>().id;
    });

    test("POST periodId inexistente -> 409 CONFLICT (FK nao resolvida)", async () => {
      const result = await apiPost("/api/class-groups", {
        name: "TURMA PERIODO FANTASMA",
        courseId: createdIds.courseId,
        periodId: "periodo-inexistente",
      });
      expect(result.status).toBe(409);
      expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    });

    test("GET ?courseId filtra turmas do curso e inclui periodo resolvido", async () => {
      const result = await apiGet(`/api/class-groups?courseId=${createdIds.courseId}`);
      expect(result.status).toBe(200);
      const groups = result.json<ClassGroup[]>();
      expect(groups.length).toBe(2);
      expect(groups.every((group) => group.courseId === createdIds.courseId)).toBe(true);
      expect(groups.every((group) => group.period && group.period.id === group.periodId)).toBe(true);
    });

    test("PATCH renomeia turma", async () => {
      const result = await apiPatch(`/api/class-groups/${createdIds.groupId}`, {
        name: "TURMA QA 1 RENOMEADA",
      });
      expect(result.status).toBe(200);
      expect(result.json<ClassGroup>().name).toBe("TURMA QA 1 RENOMEADA");
    });
  });

  describe("docentes", () => {
    test("POST cria docente; PATCH define email", async () => {
      const result = await apiPost("/api/teachers", { name: "Docente QA" });
      expect(result.status).toBe(201);
      const teacher = result.json<Teacher>();
      createdIds.teacherId = teacher.id;

      const patched = await apiPatch(`/api/teachers/${teacher.id}`, {
        email: "docente.qa@exemplo.local",
      });
      expect(patched.status).toBe(200);
      expect(patched.json<Teacher>().email).toBe("docente.qa@exemplo.local");

      const second = await apiPost("/api/teachers", { name: "Docente QA Dois" });
      expect(second.status).toBe(201);
      createdIds.teacher2Id = second.json<Teacher>().id;
    });

    test("GET lista docentes", async () => {
      const result = await apiGet("/api/teachers");
      expect(result.status).toBe(200);
      const teachers = result.json<Teacher[]>();
      expect(teachers.some((teacher) => teacher.id === createdIds.teacherId)).toBe(true);
    });
  });

  describe("disciplinas", () => {
    test("POST cria disciplina com carga semanal e docente", async () => {
      const result = await apiPost("/api/subjects", {
        name: "Disciplina QA",
        code: "DQA",
        courseId: createdIds.courseId,
        weeklyLessons: 3,
        teacherId: createdIds.teacherId,
      });
      expect(result.status).toBe(201);
      const subject = result.json<Subject>();
      expect(subject.weeklyLessons).toBe(3);
      expect(subject.teacherId).toBe(createdIds.teacherId);
      createdIds.subjectId = subject.id;
    });

    test("mesmo code no mesmo curso -> 409 CONFLICT", async () => {
      const result = await apiPost("/api/subjects", {
        name: "Duplicada",
        code: "DQA",
        courseId: createdIds.courseId,
        weeklyLessons: 1,
      });
      expect(result.status).toBe(409);
      expectErrorEnvelope(result.bodyText, 409, "CONFLICT");

      const extra = await apiPost("/api/subjects", {
        name: "Disciplina QA Extra",
        code: "DXQ",
        courseId: createdIds.courseId,
        weeklyLessons: 2,
      });
      expect(extra.status).toBe(201);
      createdIds.extraSubjectId = extra.json<Subject>().id;
    });

    test("GET ?courseId filtra disciplinas", async () => {
      const result = await apiGet(`/api/subjects?courseId=${createdIds.courseId}`);
      expect(result.status).toBe(200);
      const subjects = result.json<Subject[]>();
      expect(subjects.length).toBe(2);
    });

    test("PATCH altera carga semanal e desvincula docente", async () => {
      const result = await apiPatch(`/api/subjects/${createdIds.subjectId}`, {
        weeklyLessons: 4,
        teacherId: null,
      });
      expect(result.status).toBe(200);
      const subject = result.json<Subject>();
      expect(subject.weeklyLessons).toBe(4);
      expect(subject.teacherId).toBeNull();
    });
  });

  describe("periodos", () => {
    test("GET lista os 3 periodos com 6 aulas", async () => {
      const result = await apiGet("/api/periods");
      expect(result.status).toBe(200);
      const periods = result.json<Period[]>();
      expect(periods.length).toBe(3);
      expect(periods.map((period) => period.number)).toEqual([1, 2, 3]);
      expect(periods.every((period) => period.lessonsCount === 6)).toBe(true);
    });

    test("GET por id; PATCH lessonsCount configuravel (revertido em seguida)", async () => {
      const list = await apiGet("/api/periods");
      const period = list.json<Period[]>()[0]!;

      const patched = await apiPatch(`/api/periods/${period.id}`, { lessonsCount: 7 });
      expect(patched.status).toBe(200);
      expect(patched.json<Period>().lessonsCount).toBe(7);

      const reverted = await apiPatch(`/api/periods/${period.id}`, { lessonsCount: 6 });
      expect(reverted.status).toBe(200);
      expect(reverted.json<Period>().lessonsCount).toBe(6);
    });

    test("lessonsCount invalido -> 400 VALIDATION_ERROR", async () => {
      const list = await apiGet("/api/periods");
      const period = list.json<Period[]>()[0]!;
      const result = await apiPatch(`/api/periods/${period.id}`, { lessonsCount: 0 });
      expect(result.status).toBe(400);
      expectErrorEnvelope(result.bodyText, 400, "VALIDATION_ERROR");
    });
  });

  describe("disponibilidade de docente (bulk replace)", () => {
    test("PUT substitui grade completa; GET reflete; PUT vazio limpa", async () => {
      const slots = [
        { dayOfWeek: 1, lessonNumber: 1, status: "AVAILABLE" },
        { dayOfWeek: 2, lessonNumber: 2, status: "UNAVAILABLE", note: "reuniao" },
        { dayOfWeek: 6, lessonNumber: 6, status: "RESTRICTED" },
      ];
      const put = await putAvailability(createdIds.teacher2Id, slots);
      expect(put.status).toBe(200);

      const got = await apiGet(`/api/teachers/${createdIds.teacher2Id}/availability`);
      expect(got.status).toBe(200);
      const stored = got.json<
        Array<{ dayOfWeek: number; lessonNumber: number; status: string; note?: string | null }>
      >();
      expect(stored.length).toBe(3);
      expect(stored.find((slot) => slot.dayOfWeek === 2)?.note).toBe("reuniao");

      const cleared = await putAvailability(createdIds.teacher2Id, []);
      expect(cleared.status).toBe(200);
      const afterClear = await apiGet(`/api/teachers/${createdIds.teacher2Id}/availability`);
      expect(afterClear.json<unknown[]>()).toEqual([]);
    });

    test("slots duplicados na grade -> 400 VALIDATION_ERROR", async () => {
      const slots = [
        { dayOfWeek: 1, lessonNumber: 1, status: "AVAILABLE" },
        { dayOfWeek: 1, lessonNumber: 1, status: "UNAVAILABLE" },
      ];
      const result = await putAvailability(createdIds.teacher2Id, slots);
      expect(result.status).toBe(400);
      expectErrorEnvelope(result.bodyText, 400, "VALIDATION_ERROR");
    });

    test("docente inexistente -> 404", async () => {
      const result = await putAvailability("docente-fantasma-000", []);
      expect(result.status).toBe(404);
      expectErrorEnvelope(result.bodyText, 404, "VALIDATION_ERROR");
    });
  });

  describe("integridade referencial", () => {
    test("DELETE curso com turmas/disciplinas -> 409 CONFLICT", async () => {
      const result = await apiDelete(`/api/courses/${createdIds.courseId}`);
      expect(result.status).toBe(409);
      expectErrorEnvelope(result.bodyText, 409, "CONFLICT");
    });

    test("DELETE docente desvincula suas disciplinas (teacherId -> null) e responde 200", async () => {
      const relink = await apiPatch(`/api/subjects/${createdIds.extraSubjectId}`, {
        teacherId: createdIds.teacher2Id,
      });
      expect(relink.status).toBe(200);

      const result = await apiDelete(`/api/teachers/${createdIds.teacher2Id}`);
      expect(result.status).toBe(200);
      expect(result.json<{ deleted: boolean }>().deleted).toBe(true);

      const subject = await apiGet(`/api/subjects/${createdIds.extraSubjectId}`);
      expect(subject.status).toBe(200);
      expect(subject.json<{ teacherId: string | null }>().teacherId).toBeNull();
    });
  });
});

async function putAvailability(
  teacherId: string,
  slots: Array<{ dayOfWeek: number; lessonNumber: number; status: string; note?: string }>,
): Promise<{ status: number; bodyText: string }> {
  return authed("PUT", `/api/teachers/${teacherId}/availability`, { slots });
}
