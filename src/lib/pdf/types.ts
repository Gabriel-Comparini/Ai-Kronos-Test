import type { DayOfWeek, ScheduleEntryDTO } from "../kronos/types";

export type PdfScope = "course" | "period" | "teacher" | "full";

export const PDF_SCOPES: readonly PdfScope[] = ["course", "period", "teacher", "full"];

export interface PdfCourseRef {
  id: string;
  name: string;
  code: string;
}

export interface PdfClassGroupRef {
  id: string;
  name: string;
  courseId: string;
}

export interface PdfPeriodRef {
  id: string;
  number: number;
  name: string;
  lessonsCount: number;
}

export interface PdfTeacherRef {
  id: string;
  name: string;
}

export interface PdfScheduleRef {
  id: string;
  name: string;
  status: string;
  version: number;
}

export interface PdfGridCell {
  subjectName: string;
  detail: string;
}

export interface PdfTableSpec {
  key: string;
  title: string;
  subtitle: string;
  periodNumber: number;
  lessonsCount: number;
  cells: Record<string, PdfGridCell>;
}

export interface BuildPdfModelInput {
  scope: PdfScope;
  schedule: PdfScheduleRef;
  entries: ScheduleEntryDTO[];
  courses: PdfCourseRef[];
  classGroups: PdfClassGroupRef[];
  periods: PdfPeriodRef[];
  teachers: PdfTeacherRef[];
  targetId?: string | null;
  emittedAt?: Date;
}

export interface PdfDocumentModel {
  scope: PdfScope;
  targetLabel: string;
  scheduleLabel: string;
  emittedAt: Date;
  days: DayOfWeek[];
  tables: PdfTableSpec[];
}
