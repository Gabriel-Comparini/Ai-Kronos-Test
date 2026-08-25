import type { NextRequest } from "next/server";
import { handleApiError, jsonOk } from "@/lib/api-helpers";
import { logout } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(_request: NextRequest) {
  try {
    await logout();
    return jsonOk({ authenticated: false });
  } catch (err) {
    return handleApiError(err);
  }
}
