import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { subjectPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function getSubjectOrThrow(id: string) {
  const subject = await db.subject.findUnique({ where: { id } });
  if (!subject) throw notFoundError("Disciplina", id);
  return subject;
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const subject = await getSubjectOrThrow(id);
    return jsonOk(subject);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getSubjectOrThrow(id);
    const body = await parseJsonBody(request, subjectPatchSchema);
    const data = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.code !== undefined ? { code: body.code.toUpperCase() } : {}),
      ...(body.weeklyLessons !== undefined ? { weeklyLessons: body.weeklyLessons } : {}),
      ...(body.teacherId !== undefined ? { teacherId: body.teacherId } : {}),
    };
    const subject = await db.subject.update({ where: { id }, data });
    return jsonOk(subject);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getSubjectOrThrow(id);
    await db.subject.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
