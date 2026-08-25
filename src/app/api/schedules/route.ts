import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError, validationError } from "@/lib/errors";
import type { DayOfWeek, ScheduleStatus } from "@/lib/kronos/types";
import { scheduleCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAuth();
    const schedules = await db.schedule.findMany({
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { entries: true } } },
    });
    return jsonOk(
      schedules.map((schedule) => ({
        id: schedule.id,
        name: schedule.name,
        status: schedule.status,
        version: schedule.version,
        createdAt: schedule.createdAt,
        updatedAt: schedule.updatedAt,
        entriesCount: schedule._count.entries,
      })),
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, scheduleCreateSchema);

    const schedule = await db.$transaction(async (tx) => {
      const source = body.sourceScheduleId
        ? await tx.schedule.findUnique({
            where: { id: body.sourceScheduleId },
            include: { entries: true },
          })
        : null;
      if (body.sourceScheduleId && !source) {
        throw notFoundError("Horario", body.sourceScheduleId);
      }

      const name = body.name ?? source?.name;
      if (!name) {
        throw validationError("Nome e obrigatorio ao criar um horario sem origem.");
      }
      const status: ScheduleStatus =
        body.status ?? ((source?.status ?? "DRAFT") as ScheduleStatus);
      const version = source ? source.version + 1 : 1;
      const entriesData = body.entries ?? source?.entries.map((entry) => ({
        classGroupId: entry.classGroupId,
        subjectId: entry.subjectId,
        teacherId: entry.teacherId,
        periodId: entry.periodId,
        dayOfWeek: entry.dayOfWeek as DayOfWeek,
        lessonNumber: entry.lessonNumber,
      }));

      const created = await tx.schedule.create({
        data: { name, status, version },
      });
      if (entriesData && entriesData.length > 0) {
        await tx.scheduleEntry.createMany({
          data: entriesData.map((entry) => ({
            scheduleId: created.id,
            classGroupId: entry.classGroupId,
            subjectId: entry.subjectId,
            teacherId: entry.teacherId,
            periodId: entry.periodId,
            dayOfWeek: entry.dayOfWeek,
            lessonNumber: entry.lessonNumber,
          })),
        });
      }
      return tx.schedule.findUniqueOrThrow({
        where: { id: created.id },
        include: { _count: { select: { entries: true } } },
      });
    });

    return jsonOk(
      {
        id: schedule.id,
        name: schedule.name,
        status: schedule.status,
        version: schedule.version,
        createdAt: schedule.createdAt,
        updatedAt: schedule.updatedAt,
        entriesCount: schedule._count.entries,
      },
      201,
    );
  } catch (err) {
    return handleApiError(err);
  }
}
