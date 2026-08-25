import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { teacherCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAuth();
    const teachers = await db.teacher.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { availability: true, subjects: true, entries: true } },
      },
    });
    return jsonOk(
      teachers.map((teacher) => ({
        id: teacher.id,
        name: teacher.name,
        email: teacher.email,
        createdAt: teacher.createdAt,
        availabilityCount: teacher._count.availability,
        subjectsCount: teacher._count.subjects,
        entriesCount: teacher._count.entries,
      })),
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, teacherCreateSchema);
    const data = {
      name: body.name,
      ...(body.email !== undefined ? { email: body.email } : {}),
    };
    const teacher = await db.teacher.create({ data });
    return jsonOk(teacher, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
