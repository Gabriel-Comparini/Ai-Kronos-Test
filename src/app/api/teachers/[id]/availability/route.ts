import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { availabilityPutSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function ensureTeacherExists(id: string): Promise<void> {
  const teacher = await db.teacher.findUnique({ where: { id }, select: { id: true } });
  if (!teacher) throw notFoundError("Docente", id);
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await ensureTeacherExists(id);
    const slots = await db.teacherAvailability.findMany({
      where: { teacherId: id },
      orderBy: [{ dayOfWeek: "asc" }, { lessonNumber: "asc" }],
    });
    return jsonOk(slots);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await ensureTeacherExists(id);
    const body = await parseJsonBody(request, availabilityPutSchema);

    const slots = await db.$transaction(async (tx) => {
      await tx.teacherAvailability.deleteMany({ where: { teacherId: id } });
      if (body.slots.length > 0) {
        await tx.teacherAvailability.createMany({
          data: body.slots.map((slot) => ({
            teacherId: id,
            dayOfWeek: slot.dayOfWeek,
            lessonNumber: slot.lessonNumber,
            status: slot.status,
            note: slot.note ?? null,
          })),
        });
      }
      return tx.teacherAvailability.findMany({
        where: { teacherId: id },
        orderBy: [{ dayOfWeek: "asc" }, { lessonNumber: "asc" }],
      });
    });

    return jsonOk(slots);
  } catch (err) {
    return handleApiError(err);
  }
}
