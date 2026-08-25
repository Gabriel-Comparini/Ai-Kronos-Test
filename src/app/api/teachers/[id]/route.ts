import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { teacherPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function getTeacherOrThrow(id: string) {
  const teacher = await db.teacher.findUnique({ where: { id } });
  if (!teacher) throw notFoundError("Docente", id);
  return teacher;
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const teacher = await getTeacherOrThrow(id);
    return jsonOk(teacher);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getTeacherOrThrow(id);
    const body = await parseJsonBody(request, teacherPatchSchema);
    const data = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.email !== undefined ? { email: body.email } : {}),
    };
    const teacher = await db.teacher.update({ where: { id }, data });
    return jsonOk(teacher);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getTeacherOrThrow(id);
    await db.teacher.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
