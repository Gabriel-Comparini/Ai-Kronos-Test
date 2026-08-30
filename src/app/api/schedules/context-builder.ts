import { db } from "@/lib/db";
import type { AvailabilityStatus, GenerationContext } from "@/lib/kronos/types";

export async function buildGenerationContext(): Promise<GenerationContext> {
  const [periods, courses, classGroups, subjects, teachers, availability] = await Promise.all([
    db.period.findMany({ orderBy: { number: "asc" }, select: { id: true, number: true, lessonsCount: true } }),
    db.course.findMany({ orderBy: { code: "asc" }, select: { id: true, name: true, code: true } }),
    db.classGroup.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, courseId: true, periodId: true },
    }),
    db.subject.findMany({
      orderBy: { code: "asc" },
      select: { id: true, name: true, code: true, courseId: true, weeklyLessons: true, teacherId: true },
    }),
    db.teacher.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.teacherAvailability.findMany({ select: { teacherId: true, dayOfWeek: true, lessonNumber: true, status: true } }),
  ]);

  const availabilityMap: Record<string, Record<string, AvailabilityStatus>> = {};
  for (const slot of availability) {
    const bucket = (availabilityMap[slot.teacherId] ??= {});
    bucket[`${slot.dayOfWeek}-${slot.lessonNumber}`] = slot.status as AvailabilityStatus;
  }

  return { periods, courses, classGroups, subjects, teachers, availability: availabilityMap };
}
