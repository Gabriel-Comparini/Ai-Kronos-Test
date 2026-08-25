import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { subjectCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const courseId = new URL(request.url).searchParams.get("courseId") ?? undefined;
    const subjects = await db.subject.findMany({
      where: courseId ? { courseId } : undefined,
      orderBy: { name: "asc" },
      include: {
        teacher: { select: { id: true, name: true } },
        _count: { select: { entries: true } },
      },
    });
    return jsonOk(
      subjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        code: subject.code,
        courseId: subject.courseId,
        weeklyLessons: subject.weeklyLessons,
        teacherId: subject.teacherId,
        teacherName: subject.teacher?.name ?? null,
        entriesCount: subject._count.entries,
      })),
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, subjectCreateSchema);
    const data = {
      name: body.name,
      code: body.code.toUpperCase(),
      courseId: body.courseId,
      weeklyLessons: body.weeklyLessons,
      ...(body.teacherId !== undefined ? { teacherId: body.teacherId } : {}),
    };
    const subject = await db.subject.create({ data });
    return jsonOk(subject, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
