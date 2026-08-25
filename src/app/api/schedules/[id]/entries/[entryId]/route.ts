import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { conflictError, notFoundError } from "@/lib/errors";
import type { DayOfWeek, ScheduleEntryDTO } from "@/lib/kronos/types";
import { validateMove } from "@/lib/scheduler";
import { entryMoveSchema } from "@/lib/validation";
import { buildGenerationContext } from "../../../context-builder";

export const runtime = "nodejs";

type Params = Promise<{ id: string; entryId: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id, entryId } = await params;
    const body = await parseJsonBody(request, entryMoveSchema);

    const [schedule, entries] = await Promise.all([
      db.schedule.findUnique({ where: { id }, select: { id: true } }),
      db.scheduleEntry.findMany({
        where: { scheduleId: id },
        select: {
          id: true,
          scheduleId: true,
          classGroupId: true,
          periodId: true,
          subjectId: true,
          teacherId: true,
          dayOfWeek: true,
          lessonNumber: true,
          subject: { select: { name: true, courseId: true } },
          teacher: { select: { name: true } },
        },
      }),
    ]);
    if (!schedule) throw notFoundError("Horario", id);

    const dtos: ScheduleEntryDTO[] = entries.map((entry) => ({
      id: entry.id,
      scheduleId: entry.scheduleId,
      courseId: entry.subject.courseId,
      classGroupId: entry.classGroupId,
      periodId: entry.periodId,
      subjectId: entry.subjectId,
      subjectName: entry.subject.name,
      teacherId: entry.teacherId,
      teacherName: entry.teacher.name,
      dayOfWeek: entry.dayOfWeek as DayOfWeek,
      lessonNumber: entry.lessonNumber,
    }));

    const moved = dtos.find((dto) => dto.id === entryId);
    if (!moved) throw notFoundError("Entrada de horario", entryId);

    const context = await buildGenerationContext();
    const verdict = validateMove(dtos, entryId, { dayOfWeek: body.dayOfWeek, lessonNumber: body.lessonNumber }, context);

    if (!verdict.ok) {
      throw conflictError("Movimento invalido: existem conflitos no destino.", {
        conflicts: verdict.conflicts,
      });
    }

    const updated = await db.scheduleEntry.update({
      where: { id: entryId },
      data: { dayOfWeek: body.dayOfWeek, lessonNumber: body.lessonNumber },
      include: {
        subject: { select: { name: true, courseId: true } },
        teacher: { select: { name: true } },
      },
    });

    return jsonOk({
      id: updated.id,
      scheduleId: updated.scheduleId,
      courseId: updated.subject.courseId,
      classGroupId: updated.classGroupId,
      periodId: updated.periodId,
      subjectId: updated.subjectId,
      subjectName: updated.subject.name,
      teacherId: updated.teacherId,
      teacherName: updated.teacher.name,
      dayOfWeek: updated.dayOfWeek,
      lessonNumber: updated.lessonNumber,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
