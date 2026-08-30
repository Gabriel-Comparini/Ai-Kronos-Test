import type {
  AvailabilityStatus,
  DayOfWeek,
  GenerationContext,
  ScheduleEntryDTO,
} from "../kronos/types";
import { availabilityKey } from "./internal";

/**
 * Fixtures realistas inspiradas no seed oficial (docs/SPEC-KRONOS.md secao 10):
 * 1 curso, 3 periodos de 6 aulas, 2 turmas, 3 docentes com disponibilidade
 * parcial e 6 disciplinas vinculadas.
 */

export const COURSE_INF = { id: "c-inf", name: "Informatica", code: "INF" };

export const PERIODS = [
  { id: "p-matutino", number: 1, lessonsCount: 6 },
  { id: "p-vespertino", number: 2, lessonsCount: 6 },
  { id: "p-noturno", number: 3, lessonsCount: 6 },
];

export const GROUP_1A = { id: "g-inf1a", name: "INF 1A", courseId: COURSE_INF.id, periodId: PERIODS[0]!.id };
export const GROUP_2A = { id: "g-inf2a", name: "INF 2A", courseId: COURSE_INF.id, periodId: PERIODS[1]!.id };

export const TEACHERS = [
  { id: "t-ana", name: "Ana Souza" },
  { id: "t-bruno", name: "Bruno Lima" },
  { id: "t-carla", name: "Carla Nunes" },
];

export interface SubjectFixture {
  id: string;
  name: string;
  code: string;
  courseId: string;
  weeklyLessons: number;
  teacherId: string | null;
}

export const SUBJECTS: SubjectFixture[] = [
  { id: "s-prog", name: "Programacao", code: "PROG", courseId: COURSE_INF.id, weeklyLessons: 5, teacherId: "t-ana" },
  { id: "s-web", name: "Desenvolvimento Web", code: "WEB", courseId: COURSE_INF.id, weeklyLessons: 4, teacherId: "t-ana" },
  { id: "s-bd", name: "Banco de Dados", code: "BD", courseId: COURSE_INF.id, weeklyLessons: 4, teacherId: "t-bruno" },
  { id: "s-mat", name: "Matematica Aplicada", code: "MAT", courseId: COURSE_INF.id, weeklyLessons: 3, teacherId: "t-bruno" },
  { id: "s-red", name: "Redes de Computadores", code: "RED", courseId: COURSE_INF.id, weeklyLessons: 3, teacherId: "t-carla" },
  { id: "s-ing", name: "Ingles Tecnico", code: "ING", courseId: COURSE_INF.id, weeklyLessons: 2, teacherId: "t-carla" },
];

export interface Exclusion {
  dayOfWeek: number;
  lessonNumber: number;
}

export type ExclusionsByTeacher = Record<string, Exclusion[]>;

/** Grade AVAILABLE para dias uteis (1..5) x 6 aulas, menos exclusoes por docente. */
export function buildAvailability(
  exclusionsByTeacher: ExclusionsByTeacher = {},
): GenerationContext["availability"] {
  const availability: GenerationContext["availability"] = {};
  for (const teacher of TEACHERS) {
    const slots: Record<string, AvailabilityStatus> = {};
    for (let day = 1; day <= 5; day++) {
      for (let lesson = 1; lesson <= 6; lesson++) {
        const excluded = (exclusionsByTeacher[teacher.id] ?? []).some(
          (e) => e.dayOfWeek === day && e.lessonNumber === lesson,
        );
        if (!excluded) slots[availabilityKey(day, lesson)] = "AVAILABLE";
      }
    }
    availability[teacher.id] = slots;
  }
  return availability;
}

/** Contexto base espelhando o seed. */
export function baseContext(): GenerationContext {
  return {
    periods: PERIODS.map((p) => ({ ...p })),
    courses: [{ ...COURSE_INF }],
    classGroups: [{ ...GROUP_1A }, { ...GROUP_2A }],
    subjects: SUBJECTS.map((s) => ({ ...s })),
    teachers: TEACHERS.map((t) => ({ ...t })),
    availability: buildAvailability({
      "t-ana": [
        { dayOfWeek: 4, lessonNumber: 5 },
        { dayOfWeek: 4, lessonNumber: 6 },
      ],
      "t-bruno": [
        { dayOfWeek: 1, lessonNumber: 1 },
        { dayOfWeek: 1, lessonNumber: 2 },
      ],
      "t-carla": [
        { dayOfWeek: 5, lessonNumber: 5 },
        { dayOfWeek: 5, lessonNumber: 6 },
      ],
    }),
  };
}

let nextEntrySeq = 1;

const DEFAULT_SUBJECT = SUBJECTS[0]!;

/** Fabrica de entradas manuais para os testes do validador. */
export function makeEntry(overrides: Partial<ScheduleEntryDTO> = {}): ScheduleEntryDTO {
  return {
    id: `e-${nextEntrySeq++}`,
    courseId: COURSE_INF.id,
    classGroupId: GROUP_1A.id,
    periodId: PERIODS[0]!.id,
    subjectId: DEFAULT_SUBJECT.id,
    subjectName: DEFAULT_SUBJECT.name,
    teacherId: DEFAULT_SUBJECT.teacherId ?? "",
    teacherName: "Ana Souza",
    dayOfWeek: 1 as DayOfWeek,
    lessonNumber: 1,
    ...overrides,
  };
}
