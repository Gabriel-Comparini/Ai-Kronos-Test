import type { ScheduleEntryDTO } from "../../kronos/types";
import type {
  PdfCourseRef,
  PdfClassGroupRef,
  PdfPeriodRef,
  PdfScheduleRef,
  PdfTeacherRef,
} from "../types";

export const FIX_SCHEDULE: PdfScheduleRef = {
  id: "sch-1",
  name: "Horário Semanal 2026",
  status: "ACTIVE",
  version: 2,
};

export const FIX_COURSES: PdfCourseRef[] = [{ id: "course-1", name: "Informática", code: "INF" }];

export const FIX_GROUPS: PdfClassGroupRef[] = [
  { id: "group-1", name: "INF 1A", courseId: "course-1" },
  { id: "group-2", name: "INF 2A", courseId: "course-1" },
];

export const FIX_PERIODS: PdfPeriodRef[] = [
  { id: "period-1", number: 1, name: "Matutino", lessonsCount: 6 },
  { id: "period-2", number: 2, name: "Vespertino", lessonsCount: 6 },
];

export const FIX_TEACHERS: PdfTeacherRef[] = [
  { id: "teacher-ana", name: "Ana Souza" },
  { id: "teacher-bruno", name: "Bruno Lima" },
  { id: "teacher-carla", name: "Carla Nunes" },
];

type EntrySeed = Omit<ScheduleEntryDTO, "id" | "courseId">;

const ENTRY_SEEDS: EntrySeed[] = [
  {
    classGroupId: "group-1",
    periodId: "period-1",
    subjectId: "sub-prog",
    subjectName: "Programação",
    teacherId: "teacher-ana",
    teacherName: "Ana Souza",
    dayOfWeek: 1,
    lessonNumber: 1,
  },
  {
    classGroupId: "group-1",
    periodId: "period-1",
    subjectId: "sub-bd",
    subjectName: "Banco de Dados",
    teacherId: "teacher-bruno",
    teacherName: "Bruno Lima",
    dayOfWeek: 1,
    lessonNumber: 2,
  },
  {
    classGroupId: "group-1",
    periodId: "period-1",
    subjectId: "sub-red",
    subjectName: "Redes de Computadores",
    teacherId: "teacher-carla",
    teacherName: "Carla Nunes",
    dayOfWeek: 3,
    lessonNumber: 5,
  },
  {
    classGroupId: "group-1",
    periodId: "period-2",
    subjectId: "sub-web",
    subjectName: "Desenvolvimento Web",
    teacherId: "teacher-ana",
    teacherName: "Ana Souza",
    dayOfWeek: 2,
    lessonNumber: 4,
  },
  {
    classGroupId: "group-2",
    periodId: "period-1",
    subjectId: "sub-mat",
    subjectName: "Matemática Aplicada",
    teacherId: "teacher-bruno",
    teacherName: "Bruno Lima",
    dayOfWeek: 2,
    lessonNumber: 1,
  },
  {
    classGroupId: "group-2",
    periodId: "period-2",
    subjectId: "sub-ing",
    subjectName: "Inglês Técnico",
    teacherId: "teacher-carla",
    teacherName: "Carla Nunes",
    dayOfWeek: 6,
    lessonNumber: 3,
  },
];

export const FIX_ENTRIES: ScheduleEntryDTO[] = ENTRY_SEEDS.map((seed, index) => ({
  ...seed,
  id: `entry-${index + 1}`,
  courseId: "course-1",
  scheduleId: FIX_SCHEDULE.id,
}));

export interface FixtureEntryRow {
  id: string;
  scheduleId: string;
  classGroupId: string;
  periodId: string;
  subjectId: string;
  teacherId: string;
  dayOfWeek: number;
  lessonNumber: number;
  subject: { name: string; courseId: string };
  teacher: { name: string };
}

export function toDbRow(entry: ScheduleEntryDTO): FixtureEntryRow {
  return {
    id: entry.id,
    scheduleId: entry.scheduleId ?? FIX_SCHEDULE.id,
    classGroupId: entry.classGroupId,
    periodId: entry.periodId,
    subjectId: entry.subjectId,
    teacherId: entry.teacherId,
    dayOfWeek: entry.dayOfWeek,
    lessonNumber: entry.lessonNumber,
    subject: { name: entry.subjectName, courseId: "course-1" },
    teacher: { name: entry.teacherName },
  };
}

export const FIX_ENTRY_ROWS: FixtureEntryRow[] = FIX_ENTRIES.map(toDbRow);
