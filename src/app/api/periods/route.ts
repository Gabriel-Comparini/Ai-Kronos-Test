import { db } from "@/lib/db";
import { handleApiError, jsonOk } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";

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
