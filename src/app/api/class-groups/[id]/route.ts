import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { classGroupPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function getGroupOrThrow(id: string) {
  const group = await db.classGroup.findUnique({
    where: { id },
    include: {
      course: { select: { id: true, name: true, code: true } },
      period: { select: { id: true, number: true, name: true } },
    },
  });
  if (!group) throw notFoundError("Turma", id);
  return group;
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const group = await getGroupOrThrow(id);
    return jsonOk(group);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getGroupOrThrow(id);
    const body = await parseJsonBody(request, classGroupPatchSchema);
    const data = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.courseId !== undefined ? { courseId: body.courseId } : {}),
      ...(body.periodId !== undefined ? { periodId: body.periodId } : {}),
    };
    const group = await db.classGroup.update({ where: { id }, data });
    return jsonOk(group);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getGroupOrThrow(id);
    await db.classGroup.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
