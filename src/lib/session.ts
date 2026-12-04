import { getIronSession, type IronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { systemError } from "@/lib/errors";

export interface KronosSessionData {
  isLoggedIn: boolean;
  username: string;
}

export const SESSION_COOKIE_NAME = "kronos_session";

const SESSION_TTL_SECONDS = 60 * 60 * 8;

export const sessionOptions: SessionOptions = {
  cookieName: SESSION_COOKIE_NAME,
  password: process.env.SESSION_SECRET ?? "",
  ttl: SESSION_TTL_SECONDS,
  cookieOptions: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  },
};

export async function getSession(): Promise<IronSession<KronosSessionData>> {
  const secret = process.env.SESSION_SECRET?.trim() ?? "";
  if (secret.length < 32) {
    throw systemError(
      "Sessao nao configurada: defina SESSION_SECRET com pelo menos 32 caracteres no ambiente.",
    );
  }
  const session = await getIronSession<KronosSessionData>(await cookies(), {
    ...sessionOptions,
    password: secret,
  });
  if (!session.isLoggedIn) {
    session.isLoggedIn = false;
    session.username = "";
  }
  return session;
}
