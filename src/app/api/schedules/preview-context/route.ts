import { handleApiError, jsonOk } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { buildGenerationContext } from "../context-builder";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAuth();
    const context = await buildGenerationContext();
    return jsonOk(context);
  } catch (err) {
    return handleApiError(err);
  }
}
