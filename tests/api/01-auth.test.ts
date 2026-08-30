import { describe, expect, test } from "vitest";
import {
  api,
  expectErrorEnvelope,
  extractSessionCookie,
  getAdminCookie,
  getDevCredentials,
  hasDevCredentials,
} from "../setup/helpers";

const testWithCreds = test.skipIf(!hasDevCredentials());

describe("GET /login (pagina publica)", () => {
  test("200 e HTML", async () => {
    const result = await api("/login");
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toContain("text/html");
    expect(result.bodyText.length).toBeGreaterThan(0);
  });
});

describe("POST /api/auth/login", () => {
  test("credenciais invalidas -> 401 envelope generico", async () => {
    const result = await api("/api/auth/login", {
      method: "POST",
      body: { username: "admin", password: "senha-errada-proposital" },
    });
    expect(result.status).toBe(401);
    const envelope = expectErrorEnvelope(result.bodyText, 401, "AUTH_ERROR");
    expect(envelope.error.message).toBe("Credenciais invalidas.");
  });

  test("usuario inexistente -> mesma mensagem generica", async () => {
    const result = await api("/api/auth/login", {
      method: "POST",
      body: { username: "nao-existe", password: "qualquer" },
    });
    expect(result.status).toBe(401);
    expectErrorEnvelope(result.bodyText, 401, "AUTH_ERROR");
  });

  test("corpo invalido -> 400 VALIDATION_ERROR", async () => {
    const result = await api("/api/auth/login", {
      method: "POST",
      body: { username: "" },
    });
    expect(result.status).toBe(400);
    const envelope = expectErrorEnvelope(result.bodyText, 400, "VALIDATION_ERROR");
    const issues = envelope.error.details.issues as Record<string, unknown> | undefined;
    expect(Object.keys(issues ?? {}).length).toBeGreaterThan(0);
  });

  testWithCreds("login valido -> 200 + cookie httpOnly kronos_session", async () => {
    const { username, password } = getDevCredentials();
    const result = await api("/api/auth/login", {
      method: "POST",
      body: { username, password },
    });
    expect(result.status).toBe(200);
    expect(result.json()).toEqual({ authenticated: true });

    const setCookie = result.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("kronos_session=");
    expect(setCookie.toLowerCase()).toContain("httponly");

    const cookie = extractSessionCookie(result.headers);
    const me = await api("/api/auth/me", { cookie });
    expect(me.status).toBe(200);
    expect(me.json()).toEqual({ authenticated: true, username });
  });
});

describe("roteamento protegido pelo middleware", () => {
  test("GET /api/courses sem sessao -> 401 AUTH_ERROR", async () => {
    const result = await api("/api/courses");
    expect(result.status).toBe(401);
    expectErrorEnvelope(result.bodyText, 401, "AUTH_ERROR");
  });

  test("GET /admin sem sessao -> redirect para /login", async () => {
    const result = await api("/admin", { headers: {} });
    expect([302, 307]).toContain(result.status);
    expect(result.headers.get("location")).toContain("/login");
  });

  test("GET /api/auth/me sem sessao -> 401 AUTH_ERROR", async () => {
    const result = await api("/api/auth/me");
    expect(result.status).toBe(401);
    expectErrorEnvelope(result.bodyText, 401, "AUTH_ERROR");
  });
});

describe("POST /api/auth/logout", () => {
  // Sessao stateless (separador assinado no cookie). Logout limpa o cookie:
  // apos ele, requisicoes SEM o cookie sao 401. Replay de um token antigo
  // re-hidrata a sessao (a revogacao server-side e pos-contract neste modelo).
  testWithCreds("encerra sessao: responde 200 e limpa o cookie kronos_session", async () => {
    const cookie = await getAdminCookie();
    const logout = await api("/api/auth/logout", { method: "POST", cookie });
    expect(logout.status).toBe(200);

    const setCookie = logout.headers.get("set-cookie") ?? "";
    expect(setCookie.toLowerCase()).toContain("kronos_session=");
    expect(setCookie.toLowerCase()).toContain("max-age=0");

    const me = await api("/api/auth/me");
    expect(me.status).toBe(401);
    expectErrorEnvelope(me.bodyText, 401, "AUTH_ERROR");
  });

  testWithCreds("apos logout, acesso sem cookie a API protegida e 401", async () => {
    const cookie = await getDevCredentialsAndLogin();
    const logout = await api("/api/auth/logout", { method: "POST", cookie });
    expect(logout.status).toBe(200);

    const courses = await api("/api/courses");
    expect(courses.status).toBe(401);
  });
});

async function getDevCredentialsAndLogin(): Promise<string> {
  const { username, password } = getDevCredentials();
  const result = await api("/api/auth/login", {
    method: "POST",
    body: { username, password },
  });
  return extractSessionCookie(result.headers);
}
