export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6;

export type AvailabilityStatus = "AVAILABLE" | "UNAVAILABLE" | "BUSY" | "RESTRICTED";

export type ScheduleStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export type ConflictKind =
  | "TEACHER_DOUBLE_BOOKED"
  | "GROUP_DOUBLE_BOOKED"
  | "TEACHER_UNAVAILABLE"
  | "SUBJECT_INCOMPLETE"
  | "LOAD_MISMATCH"
  | "PERIOD_VIOLATION";

export interface SlotRef {
  dayOfWeek: DayOfWeek;
  lessonNumber: number;
}

export interface ConflictItem {
  kind: ConflictKind;
  message: string;
  entityIds: string[];
  slot?: SlotRef;
  suggestion?: string;
}

export interface ScheduleEntryDTO {
  id: string;
  scheduleId?: string;
  courseId: string;
  classGroupId: string;
  periodId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  dayOfWeek: DayOfWeek;
  lessonNumber: number;
}

export interface GenerationContext {
  periods: { id: string; number: number; lessonsCount: number }[];
  courses: { id: string; name: string; code: string }[];
  classGroups: { id: string; name: string; courseId: string; periodId: string }[];
  subjects: {
    id: string;
    name: string;
    code: string;
    courseId: string;
    weeklyLessons: number;
    teacherId: string | null;
  }[];
  teachers: { id: string; name: string }[];
  availability: Record<string, Record<string, AvailabilityStatus>>;
}

export interface GenerateResult {
  ok: boolean;
  entries: ScheduleEntryDTO[];
  conflicts: ConflictItem[];
  stats: { placed: number; required: number; teachersUsed: number };
}
