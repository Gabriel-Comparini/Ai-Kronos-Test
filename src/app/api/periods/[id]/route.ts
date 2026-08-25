import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { notFoundError } from "@/lib/errors";
import { periodPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

async function getPeriodOrThrow(id: string) {
  const period = await db.period.findUnique({ where: { id } });
  if (!period) throw notFoundError("Periodo", id);
  return period;
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const period = await getPeriodOrThrow(id);
    return jsonOk(period);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getPeriodOrThrow(id);
    const body = await parseJsonBody(request, periodPatchSchema);
    const data = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.lessonsCount !== undefined ? { lessonsCount: body.lessonsCount } : {}),
    };
    const period = await db.period.update({ where: { id }, data });
    return jsonOk(period);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    await requireAuth();
    const { id } = await params;
    await getPeriodOrThrow(id);
    await db.period.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
