import { compare, hashSync } from "bcryptjs";
import { createHash, timingSafeEqual } from "node:crypto";
import { authError, systemError } from "@/lib/errors";
import { getSession, type KronosSessionData } from "@/lib/session";

const BCRYPT_COST = 10;

let cachedDummyHash: string | null = null;

function getDummyHash(): string {
  cachedDummyHash ??= hashSync("kronos-timing-equalizer", BCRYPT_COST);
  return cachedDummyHash;
}

function safeEqualStrings(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export interface AuthConfig {
  username: string;
  passwordHash: string;
}

function normalizePasswordHash(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\\$/g, "$");
}

export function getAuthConfig(): AuthConfig {
  const username = process.env.AUTH_USERNAME?.trim();
  const rawHash = process.env.AUTH_PASSWORD_HASH;
  const passwordHash = rawHash ? normalizePasswordHash(rawHash) : "";
  if (!username || passwordHash.length < 20) {
    throw systemError(
      "Autenticacao nao configurada: defina AUTH_USERNAME e AUTH_PASSWORD_HASH no ambiente.",
    );
  }
  return { username, passwordHash };
}

export async function verifyCredentials(username: string, password: string): Promise<boolean> {
  const config = getAuthConfig();
  if (!safeEqualStrings(username, config.username)) {
    await compare(password, getDummyHash());
    return false;
  }
  return compare(password, config.passwordHash);
}

export async function loginAs(username: string): Promise<void> {
  const session = await getSession();
  session.isLoggedIn = true;
  session.username = username;
  await session.save();
}

export async function logout(): Promise<void> {
  const session = await getSession();
  session.isLoggedIn = false;
  session.username = "";
  session.destroy();
}

export async function requireAuth(): Promise<KronosSessionData> {
  const session = await getSession();
  if (!session.isLoggedIn || !session.username) {
    throw authError();
  }
  return { isLoggedIn: true, username: session.username };
}
