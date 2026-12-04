import { hashSync } from "bcryptjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAuthConfig, verifyCredentials } from "./auth";
import { ApiError } from "./errors";
import { periodCreateSchema } from "./validation";

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

describe("auth config & verification", () => {
  const originalUsername = process.env.AUTH_USERNAME;
  const originalHash = process.env.AUTH_PASSWORD_HASH;

  afterEach(() => {
    if (originalUsername === undefined) delete process.env.AUTH_USERNAME;
    else process.env.AUTH_USERNAME = originalUsername;

    if (originalHash === undefined) delete process.env.AUTH_PASSWORD_HASH;
    else process.env.AUTH_PASSWORD_HASH = originalHash;
  });

  it("normaliza hash bcrypt escapado (\\$) e com aspas acidentais", async () => {
    const hash = hashSync("SenhaSegura123", 10);
    process.env.AUTH_USERNAME = " admin ";
    process.env.AUTH_PASSWORD_HASH = `"${hash.replace(/\$/g, "\\$")}"`;

    const cfg = getAuthConfig();
    expect(cfg.username).toBe("admin");
    expect(cfg.passwordHash).toBe(hash);
    expect(await verifyCredentials("admin", "SenhaSegura123")).toBe(true);
    expect(await verifyCredentials("admin", "errada")).toBe(false);
    expect(await verifyCredentials("outro", "SenhaSegura123")).toBe(false);
  });

  it("lanca SYSTEM_ERROR quando variaveis de auth estao ausentes", () => {
    delete process.env.AUTH_USERNAME;
    delete process.env.AUTH_PASSWORD_HASH;
    expect(() => getAuthConfig()).toThrow(ApiError);
  });
});

describe("periodCreateSchema", () => {
  it("aceita periodo valido e aplica default lessonsCount=6", () => {
    const parsed = periodCreateSchema.parse({ number: 1, name: "Matutino" });
    expect(parsed).toEqual({ number: 1, name: "Matutino", lessonsCount: 6 });
  });

  it("rejeita numero de periodo ou aulas fora do limite", () => {
    expect(() => periodCreateSchema.parse({ number: 0, name: "Zero" })).toThrow();
    expect(() => periodCreateSchema.parse({ number: 1, name: "X", lessonsCount: 15 })).toThrow();
  });
});
