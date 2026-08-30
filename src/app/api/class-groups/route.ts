import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { classGroupCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const courseId = new URL(request.url).searchParams.get("courseId") ?? undefined;
    const groups = await db.classGroup.findMany({
      where: courseId ? { courseId } : undefined,
      orderBy: { name: "asc" },
      include: {
        course: { select: { id: true, name: true, code: true } },
        period: { select: { id: true, number: true, name: true } },
        _count: { select: { entries: true } },
      },
    });
    return jsonOk(
      groups.map((group) => ({
        id: group.id,
        name: group.name,
        courseId: group.courseId,
        course: group.course,
        periodId: group.periodId,
        period: group.period,
        entriesCount: group._count.entries,
      })),
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, classGroupCreateSchema);
    const group = await db.classGroup.create({ data: body });
    return jsonOk(group, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
