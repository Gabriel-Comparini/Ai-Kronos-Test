import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { coursePatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function getCourseOrThrow(id: string) {
  const course = await db.course.findUnique({ where: { id } });
  if (!course) throw notFoundError("Curso", id);
  return course;
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const course = await getCourseOrThrow(id);
    return jsonOk(course);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getCourseOrThrow(id);
    const body = await parseJsonBody(request, coursePatchSchema);
    const data = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.code !== undefined ? { code: body.code.toUpperCase() } : {}),
    };
    const course = await db.course.update({ where: { id }, data });
    return jsonOk(course);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getCourseOrThrow(id);
    await db.course.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
