import type { NextRequest } from "next/server";
import { handleApiError, jsonOk } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(_request: NextRequest) {
  try {
    const session = await requireAuth();
    return jsonOk({ authenticated: true, username: session.username });
  } catch (err) {
    return handleApiError(err);
  }
}
