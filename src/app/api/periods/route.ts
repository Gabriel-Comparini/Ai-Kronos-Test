import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { periodCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAuth();
    const periods = await db.period.findMany({ orderBy: { number: "asc" } });
    return jsonOk(periods);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, periodCreateSchema);
    const period = await db.period.create({
      data: {
        number: body.number,
        name: body.name,
        lessonsCount: body.lessonsCount,
      },
    });
    return jsonOk(period, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
