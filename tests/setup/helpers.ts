import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, inject } from "vitest";

export function getBaseUrl(): string {
  const injectUntyped = inject as unknown as (key: string) => unknown;
  return injectUntyped("kronosBaseUrl") as string;
}

const setupDir = path.dirname(fileURLToPath(import.meta.url));
export const projectRoot = path.resolve(setupDir, "..", "..");

export function reseedDatabase(): void {
  const result = spawnSync(
    process.execPath,
    [
      path.join(projectRoot, "node_modules", "tsx", "dist", "cli.mjs"),
      path.join(projectRoot, "scripts", "seed.ts"),
    ],
    { cwd: projectRoot, encoding: "utf8", timeout: 120_000 },
  );
  if (result.status !== 0) {
    throw new Error(
      `[kronos-it] npm run db:seed falhou:\n${result.stdout}\n${result.stderr}`,
    );
  }
}

export interface DevCredentials {
  username: string;
  password: string;
}

export function hasDevCredentials(): boolean {
  return Boolean(
    process.env.DEV_PASSWORD ?? process.env.KRONOS_TEST_PASSWORD ?? readLocalPasswordFile(),
  );
}

export function getDevCredentials(): DevCredentials {
  const username = process.env.DEV_USERNAME ?? process.env.KRONOS_TEST_USERNAME ?? "admin";
  const password =
    process.env.DEV_PASSWORD ??
    process.env.KRONOS_TEST_PASSWORD ??
    readLocalPasswordFile();
  if (!password) {
    throw new Error(
      "Credenciais de dev ausentes: defina DEV_PASSWORD no .env local (nunca hardcoded na suite).",
    );
  }
  return { username, password };
}

function readLocalPasswordFile(): string | undefined {
  try {
    const raw = readFileSync(
      path.join(setupDir, "dev-credentials.local.json"),
      "utf8",
    );
    const parsed = JSON.parse(raw) as { password?: string };
    return parsed.password || undefined;
  } catch {
    return undefined;
  }
}

export interface ApiResult<TBody = unknown> {
  status: number;
  headers: Headers;
  bodyText: string;
  json<T = TBody>(): T;
}

export async function api(
  pathname: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string | null;
    headers?: Record<string, string>;
  } = {},
): Promise<ApiResult> {
  const { method = "GET", body, cookie, headers = {} } = options;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${getBaseUrl()}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const bodyText = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    bodyText,
    json: <T = unknown>() => JSON.parse(bodyText) as T,
  };
}

let adminCookiePromise: Promise<string> | null = null;

export function getAdminCookie(): Promise<string> {
  adminCookiePromise ??= loginAsAdmin();
  return adminCookiePromise;
}

async function loginAsAdmin(): Promise<string> {
  const { username, password } = getDevCredentials();
  const result = await api("/api/auth/login", {
    method: "POST",
    body: { username, password },
  });
  expect(result.status).toBe(200);
  return extractSessionCookie(result.headers);
}

export function extractSessionCookie(headers: Headers): string {
  const setCookie = headers.get("set-cookie") ?? "";
  const match = /kronos_session=[^;]+/.exec(setCookie);
  expect(match, `cookie kronos_session ausente no Set-Cookie: ${setCookie}`).toBeTruthy();
  return match![0];
}

export async function authed(
  method: string,
  pathname: string,
  body?: unknown,
): Promise<ApiResult> {
  return api(pathname, { method, body, cookie: await getAdminCookie() });
}

export async function apiGet(pathname: string): Promise<ApiResult> {
  return authed("GET", pathname);
}

export async function apiPost(pathname: string, body?: unknown): Promise<ApiResult> {
  return authed("POST", pathname, body);
}

export async function apiPatch(pathname: string, body?: unknown): Promise<ApiResult> {
  return authed("PATCH", pathname, body);
}

export async function apiDelete(pathname: string): Promise<ApiResult> {
  return authed("DELETE", pathname);
}

interface ErrorEnvelopeLike {
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
  };
}

export function expectErrorEnvelope(
  bodyText: string,
  expectedStatus: number,
  expectedCode: string,
): ErrorEnvelopeLike {
  const parsed = JSON.parse(bodyText) as ErrorEnvelopeLike;
  expect(parsed.error).toBeDefined();
  expect(parsed.error.code).toBe(expectedCode);
  expect(typeof parsed.error.message).toBe("string");
  expect(parsed.error.message.length).toBeGreaterThan(0);
  expect(parsed.error.details).toBeDefined();
  return parsed;
}
