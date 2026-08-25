import { NextResponse, type NextRequest } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-helpers";
import { ApiError } from "@/lib/errors";
import { loginAs, verifyCredentials } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await parseJsonBody(request, loginSchema);
    const valid = await verifyCredentials(body.username.trim(), body.password);
    if (!valid) {
      console.log("[kronos] falha de login: credenciais invalidas");
      throw new ApiError("AUTH_ERROR", "Credenciais invalidas.");
    }
    await loginAs(body.username.trim());
    return NextResponse.json({ authenticated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
