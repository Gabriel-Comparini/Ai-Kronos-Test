import { notFoundError, validationError } from "../errors";
import type { DayOfWeek, ScheduleEntryDTO } from "../kronos/types";
import type {
  BuildPdfModelInput,
  PdfClassGroupRef,
  PdfCourseRef,
  PdfDocumentModel,
  PdfGridCell,
  PdfPeriodRef,
  PdfTableSpec,
} from "./types";

export const DAY_NAMES: Record<DayOfWeek, string> = {
  1: "Segunda-feira",
  2: "Terça-feira",
  3: "Quarta-feira",
  4: "Quinta-feira",
  5: "Sexta-feira",
  6: "Sábado",
};

export const PDF_MIN_DAY: DayOfWeek = 1;
export const PDF_STANDARD_MAX_DAY: DayOfWeek = 5;
export const PDF_WEEK_MAX_DAY: DayOfWeek = 6;

export function pdfCellKey(dayOfWeek: number, lessonNumber: number): string {
  return `${dayOfWeek}-${lessonNumber}`;
}

export function resolvePdfDays(entries: Pick<ScheduleEntryDTO, "dayOfWeek">[]): DayOfWeek[] {
  const usesSaturday = entries.some((entry) => entry.dayOfWeek === PDF_WEEK_MAX_DAY);
  const maxDay: DayOfWeek = usesSaturday ? PDF_WEEK_MAX_DAY : PDF_STANDARD_MAX_DAY;
  const days: DayOfWeek[] = [];
  for (let day = PDF_MIN_DAY; day <= maxDay; day += 1) {
    days.push(day as DayOfWeek);
  }
  return days;
}

function requireTargetId(scope: string, targetId?: string | null): string {
  if (!targetId || !targetId.trim()) {
    throw validationError(`O campo targetId e obrigatorio para o escopo "${scope}".`);
  }
  return targetId;
}

function resolveCourseFilter(
  input: BuildPdfModelInput,
  targetId: string,
): { label: string; matches: (entry: ScheduleEntryDTO) => boolean } {
  const groupById = new Map(input.classGroups.map((group) => [group.id, group]));
  const singleGroup = groupById.get(targetId);
  if (singleGroup) {
    return {
      label: `Turma ${singleGroup.name}`,
      matches: (entry) => entry.classGroupId === singleGroup.id,
    };
  }
  const course = input.courses.find((c) => c.id === targetId);
  if (!course) {
    throw notFoundError("Curso ou turma", targetId);
  }
  const groupIds = new Set(
    input.classGroups.filter((group) => group.courseId === course.id).map((group) => group.id),
  );
  return {
    label: `Curso ${course.name} (${course.code})`,
    matches: (entry) => groupIds.has(entry.classGroupId),
  };
}

function selectScopedEntries(input: BuildPdfModelInput): {
  entries: ScheduleEntryDTO[];
  targetLabel: string;
} {
  switch (input.scope) {
    case "full":
      return { entries: input.entries, targetLabel: "Grade geral de horários" };
    case "course": {
      const targetId = requireTargetId(input.scope, input.targetId);
      const filter = resolveCourseFilter(input, targetId);
      return {
        entries: input.entries.filter(filter.matches),
        targetLabel: filter.label,
      };
    }
    case "period": {
      const targetId = requireTargetId(input.scope, input.targetId);
      const period = input.periods.find((p) => p.id === targetId);
      if (!period) throw notFoundError("Periodo", targetId);
      return {
        entries: input.entries.filter((entry) => entry.periodId === period.id),
        targetLabel: `Período ${period.number} - ${period.name}`,
      };
    }
    case "teacher": {
      const targetId = requireTargetId(input.scope, input.targetId);
      const teacher = input.teachers.find((t) => t.id === targetId);
      if (!teacher) throw notFoundError("Docente", targetId);
      return {
        entries: input.entries.filter((entry) => entry.teacherId === teacher.id),
        targetLabel: `Docente ${teacher.name}`,
      };
    }
  }
}

function formatScheduleLabel(schedule: BuildPdfModelInput["schedule"]): string {
  const versionPart = schedule.version > 1 ? ` - v${schedule.version}` : "";
  return `"${schedule.name}" (${schedule.status}${versionPart})`;
}

export function buildPdfDocumentModel(input: BuildPdfModelInput): PdfDocumentModel {
  const { entries, targetLabel } = selectScopedEntries(input);

  const groupById = new Map<string, PdfClassGroupRef>(input.classGroups.map((g) => [g.id, g]));
  const periodById = new Map<string, PdfPeriodRef>(input.periods.map((p) => [p.id, p]));
  const courseById = new Map<string, PdfCourseRef>(input.courses.map((c) => [c.id, c]));

  const buckets = new Map<string, ScheduleEntryDTO[]>();
  for (const entry of entries) {
    const key = `${entry.classGroupId}|${entry.periodId}`;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(entry);
    } else {
      buckets.set(key, [entry]);
    }
  }

  const tables: PdfTableSpec[] = [];
  for (const [key, bucket] of buckets) {
    const [classGroupId, periodId] = key.split("|");
    const group = groupById.get(classGroupId ?? "");
    const period = periodById.get(periodId ?? "");
    if (!group || !period) continue;
    const course = courseById.get(group.courseId);
    const cells: Record<string, PdfGridCell> = {};
    for (const entry of bucket) {
      cells[pdfCellKey(entry.dayOfWeek, entry.lessonNumber)] = {
        subjectName: entry.subjectName,
        detail: input.scope === "teacher" ? "" : entry.teacherName,
      };
    }
    tables.push({
      key,
      title: `Turma ${group.name}`,
      subtitle: `${course ? `${course.name} (${course.code})` : "Curso não vinculado"} | Período ${period.number} - ${period.name}`,
      periodNumber: period.number,
      lessonsCount: Math.max(1, period.lessonsCount),
      cells,
    });
  }

  tables.sort((a, b) => {
    const byTitle = a.title.localeCompare(b.title, "pt-BR");
    if (byTitle !== 0) return byTitle;
    return a.periodNumber - b.periodNumber;
  });

  return {
    scope: input.scope,
    targetLabel,
    scheduleLabel: formatScheduleLabel(input.schedule),
    emittedAt: input.emittedAt ?? new Date(),
    days: resolvePdfDays(entries),
    tables,
  };
}
