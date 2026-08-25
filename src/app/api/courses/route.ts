import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { courseCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAuth();
    const courses = await db.course.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { classGroups: true, subjects: true } },
      },
    });
    return jsonOk(
      courses.map((course) => ({
        id: course.id,
        name: course.name,
        code: course.code,
        createdAt: course.createdAt,
        classGroupsCount: course._count.classGroups,
        subjectsCount: course._count.subjects,
      })),
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, courseCreateSchema);
    const course = await db.course.create({
      data: { name: body.name, code: body.code.toUpperCase() },
    });
    return jsonOk(course, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
