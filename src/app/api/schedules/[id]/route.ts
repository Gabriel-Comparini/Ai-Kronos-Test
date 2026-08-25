import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { schedulePatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function getScheduleOrThrow(id: string) {
  const schedule = await db.schedule.findUnique({ where: { id } });
  if (!schedule) throw notFoundError("Horario", id);
  return schedule;
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const schedule = await getScheduleOrThrow(id);
    const entries = await db.scheduleEntry.findMany({
      where: { scheduleId: id },
      orderBy: [{ dayOfWeek: "asc" }, { lessonNumber: "asc" }],
      include: {
        subject: { select: { name: true, courseId: true } },
        teacher: { select: { name: true } },
      },
    });
    return jsonOk({
      id: schedule.id,
      name: schedule.name,
      status: schedule.status,
      version: schedule.version,
      createdAt: schedule.createdAt,
      updatedAt: schedule.updatedAt,
      entries: entries.map((entry) => ({
        id: entry.id,
        scheduleId: entry.scheduleId,
        courseId: entry.subject.courseId,
        classGroupId: entry.classGroupId,
        periodId: entry.periodId,
        subjectId: entry.subjectId,
        subjectName: entry.subject.name,
        teacherId: entry.teacherId,
        teacherName: entry.teacher.name,
        dayOfWeek: entry.dayOfWeek,
        lessonNumber: entry.lessonNumber,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getScheduleOrThrow(id);
    const body = await parseJsonBody(request, schedulePatchSchema);
    const data = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
    };
    const schedule = await db.schedule.update({ where: { id }, data });
    return jsonOk(schedule);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getScheduleOrThrow(id);
    await db.schedule.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
