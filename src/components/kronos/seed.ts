import type {
  AvailabilityStatus,
  DayOfWeek,
  ScheduleEntryDTO,
} from "@/lib/kronos/types";
import { assignedPeriodIndex, generateSchedule } from "./scheduler-client";

export interface CourseRecord {
  id: string;
  name: string;
  code: string;
  createdAt: string;
}

export interface ClassGroupRecord {
  id: string;
  name: string;
  courseId: string;
}

export interface PeriodRecord {
  id: string;
  number: number;
  name: string;
  lessonsCount: number;
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string;
  courseId: string;
  weeklyLessons: number;
  teacherId: string | null;
}

export interface TeacherRecord {
  id: string;
  name: string;
  email: string | null;
  createdAt: string;
}

export type AvailabilityMap = Record<string, Record<string, AvailabilityStatus>>;

export interface ScheduleRecord {
  id: string;
  name: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  version: number;
  createdAt: string;
  updatedAt: string;
  entries: ScheduleEntryDTO[];
}

export interface KronosState {
  courses: CourseRecord[];
  classGroups: ClassGroupRecord[];
  periods: PeriodRecord[];
  subjects: SubjectRecord[];
  teachers: TeacherRecord[];
  availability: AvailabilityMap;
  schedules: ScheduleRecord[];
}

const CREATED_AT = "2026-08-10T09:00:00-03:00";

function availabilityRow(
  cells: Array<[DayOfWeek, number, AvailabilityStatus]>,
): Record<string, AvailabilityStatus> {
  const map: Record<string, AvailabilityStatus> = {};
  for (const [day, lesson, status] of cells) {
    map[`${day}-${lesson}`] = status;
  }
  return map;
}

function fullWeek(): Array<[DayOfWeek, number, AvailabilityStatus]> {
  const cells: Array<[DayOfWeek, number, AvailabilityStatus]> = [];
  for (let day = 1 as DayOfWeek; day <= 6; day = (day + 1) as DayOfWeek) {
    for (let lesson = 1; lesson <= 6; lesson += 1) {
      cells.push([day, lesson, "AVAILABLE"]);
    }
  }
  return cells;
}

export function createSeedState(): KronosState {
  const courses: CourseRecord[] = [
    { id: "crs-inf", name: "Informática", code: "INF", createdAt: CREATED_AT },
  ];

  const periods: PeriodRecord[] = [
    { id: "per-1", number: 1, name: "1º período", lessonsCount: 6 },
    { id: "per-2", number: 2, name: "2º período", lessonsCount: 6 },
    { id: "per-3", number: 3, name: "3º período", lessonsCount: 6 },
  ];

  const classGroups: ClassGroupRecord[] = [
    { id: "tg-inf-1a", name: "Informática 1º A", courseId: "crs-inf" },
    { id: "tg-inf-2a", name: "Informática 2º A", courseId: "crs-inf" },
  ];

  const teachers: TeacherRecord[] = [
    {
      id: "tch-ana",
      name: "Ana Ribeiro",
      email: "ana.ribeiro@etecbq.sp.gov.br",
      createdAt: CREATED_AT,
    },
    {
      id: "tch-bruno",
      name: "Bruno Campos",
      email: "bruno.campos@etecbq.sp.gov.br",
      createdAt: CREATED_AT,
    },
    {
      id: "tch-carla",
      name: "Carla Dias",
      email: "carla.dias@etecbq.sp.gov.br",
      createdAt: CREATED_AT,
    },
  ];

  const subjects: SubjectRecord[] = [
    {
      id: "sub-pi",
      name: "Programação I",
      code: "PI",
      courseId: "crs-inf",
      weeklyLessons: 4,
      teacherId: "tch-ana",
    },
    {
      id: "sub-alg",
      name: "Algoritmos",
      code: "ALG",
      courseId: "crs-inf",
      weeklyLessons: 3,
      teacherId: "tch-ana",
    },
    {
      id: "sub-bd",
      name: "Banco de Dados",
      code: "BD",
      courseId: "crs-inf",
      weeklyLessons: 3,
      teacherId: "tch-bruno",
    },
    {
      id: "sub-rc",
      name: "Redes de Computadores",
      code: "RC",
      courseId: "crs-inf",
      weeklyLessons: 2,
      teacherId: "tch-bruno",
    },
    {
      id: "sub-mat",
      name: "Matemática Aplicada",
      code: "MAT",
      courseId: "crs-inf",
      weeklyLessons: 3,
      teacherId: "tch-carla",
    },
    {
      id: "sub-pin",
      name: "Projeto Integrador",
      code: "PIN",
      courseId: "crs-inf",
      weeklyLessons: 2,
      teacherId: "tch-carla",
    },
  ];

  const anaCells = fullWeek();
  for (const cell of anaCells) {
    const [day, lesson] = cell;
    if (day === 2 && lesson >= 5) cell[2] = "UNAVAILABLE";
    if (day === 5 && lesson <= 2) cell[2] = "BUSY";
    if (day === 3 && lesson === 6) cell[2] = "RESTRICTED";
  }

  const brunoCells = fullWeek();
  for (const cell of brunoCells) {
    const [day, lesson] = cell;
    if (day === 1 && lesson >= 5) cell[2] = "UNAVAILABLE";
    if (day === 4 && lesson === 1) cell[2] = "UNAVAILABLE";
    if (day === 3 && lesson <= 2) cell[2] = "BUSY";
    if (day === 6 && lesson === 3) cell[2] = "RESTRICTED";
  }

  const carlaCells = fullWeek();
  for (const cell of carlaCells) {
    const [day, lessonNumber] = cell;
    if (day === 6) cell[2] = "RESTRICTED";
    if (day === 5 && lessonNumber === 6) cell[2] = "UNAVAILABLE";
  }

  const availability: AvailabilityMap = {
    "tch-ana": availabilityRow(anaCells),
    "tch-bruno": availabilityRow(brunoCells),
    "tch-carla": availabilityRow(carlaCells),
  };

  const state: KronosState = {
    courses,
    classGroups,
    periods,
    subjects,
    teachers,
    availability,
    schedules: [],
  };

  const context = toGenerationContext(state);
  const result = generateSchedule(context);

  if (result.entries.length > 0) {
    state.schedules.push({
      id: "sch-seed-1",
      name: "Semestre letivo — exemplo",
      status: "ACTIVE",
      version: 1,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
      entries: result.entries.map((entry, index) => ({
        ...entry,
        id: `ent-${index + 1}`,
        scheduleId: "sch-seed-1",
      })),
    });
  }

  return state;
}

export function toGenerationContext(state: KronosState) {
  return {
    periods: state.periods
      .slice()
      .sort((a, b) => a.number - b.number)
      .map((p) => ({ id: p.id, number: p.number, lessonsCount: p.lessonsCount })),
    courses: state.courses.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
    })),
    classGroups: state.classGroups.map((g) => ({
      id: g.id,
      name: g.name,
      courseId: g.courseId,
    })),
    subjects: state.subjects.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      courseId: s.courseId,
      weeklyLessons: s.weeklyLessons,
      teacherId: s.teacherId,
    })),
    teachers: state.teachers.map((t) => ({ id: t.id, name: t.name })),
    availability: state.availability,
  };
}

export function periodOfGroup(state: KronosState, groupId: string) {
  const groupIndex = state.classGroups.findIndex((g) => g.id === groupId);
  const periods = state.periods.slice().sort((a, b) => a.number - b.number);
  return periods[assignedPeriodIndex(groupIndex, periods.length)];
}
