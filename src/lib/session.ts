import { getIronSession, type IronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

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
  const session = await getIronSession<KronosSessionData>(await cookies(), sessionOptions);
  if (!session.isLoggedIn) {
    session.isLoggedIn = false;
    session.username = "";
  }
  return session;
}
