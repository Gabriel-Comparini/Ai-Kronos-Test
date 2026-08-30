import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { GlobalSetupContext } from "vitest/node";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

function provideUntyped(provide: unknown): (key: string, value: unknown) => void {
  return provide as (key: string, value: unknown) => void;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Falha ao obter porta livre."));
        return;
      }
      const port = address.port;
      server.close(() => resolve(port));
    });
  });
}

function run(command: string, args: string[], label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [command, ...args], {
      cwd: projectRoot,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    });
    let output = "";
    child.stdout?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`[${label}] exit ${code}\n${output.slice(-4000)}`));
    });
  });
}

async function waitForServer(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError = "";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${url}/login`, { redirect: "manual" });
      if (response.status > 0) return;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Servidor Next nao ficou pronto em ${url} (${timeoutMs}ms). Ultimo erro: ${lastError}`);
}

let serverProcess: ChildProcess | null = null;
let escapedServerEnv: Record<string, string> | null = null;

function loadDotEnv(): void {
  try {
    const raw = readFileSync(path.join(projectRoot, ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!match) continue;
      const key = match[1]!;
      let value = match[2]!.trim();
      value = value.replace(/^["']|["']$/g, "").replace(/\\\$/g, "$");
      if (!(key in process.env)) process.env[key] = value;
    }
    // Valores cujo `$` precisa ser preservado (bcrypt hash) nao podem ser
    // expandidos pelo dotenv-expand do Next. Guardamos a forma ESCAPADA
    // (como esta no arquivo) para repassar ao `next start`, onde a expansao
    // correta e feita pelo proprio Next. Sem isso, o hash e corrompido e o
    // login valido falha com 401 (causa da suite toda vermelha).
    escapedServerEnv = {};
    for (const line of raw.split(/\r?\n/)) {
      const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!match) continue;
      const key = match[1]!;
      let value = match[2]!.trim();
      value = value.replace(/^["']|["']$/g, "");
      escapedServerEnv[key] = value;
    }
  } catch {
    console.warn("[kronos-it] .env local nao encontrado — seguindo sem variaveis extras.");
  }
}

export default async function setup({ provide }: GlobalSetupContext): Promise<void> {
  loadDotEnv();
  if (!process.env.DEV_PASSWORD && !process.env.KRONOS_TEST_PASSWORD) {
    console.warn(
      "[kronos-it] AVISO: DEV_PASSWORD ausente no .env local — cenarios que dependem de login serao PULADOS.",
    );
  }
  console.log("[kronos-it] Repopulando banco de dados com seed...");
  await run(
    path.join(projectRoot, "node_modules", "tsx", "dist", "cli.mjs"),
    [path.join(projectRoot, "scripts", "seed.ts")],
    "seed",
  );

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`[kronos-it] Iniciando next start em ${baseUrl}...`);

  serverProcess = spawn(
    process.execPath,
    [
      path.join(projectRoot, "node_modules", "next", "dist", "bin", "next"),
      "start",
      "-p",
      String(port),
      "-H",
      "127.0.0.1",
    ],
    {
      cwd: projectRoot,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        ...(escapedServerEnv ?? {}),
        NODE_ENV: "production",
      },
    },
  );

  let serverOutput = "";
  serverProcess.stdout?.on("data", (chunk: Buffer) => {
    serverOutput += chunk.toString();
  });
  serverProcess.stderr?.on("data", (chunk: Buffer) => {
    serverOutput += chunk.toString();
  });
  serverProcess.once("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[kronos-it] servidor saiu com codigo ${code}\n${serverOutput.slice(-4000)}`);
    }
  });

  await waitForServer(baseUrl, 90_000);
  provideUntyped(provide)("kronosBaseUrl", baseUrl);
  console.log("[kronos-it] Servidor pronto.");
}

export async function teardown(): Promise<void> {
  if (!serverProcess) return;
  const pid = serverProcess.pid;
  if (!pid) return;
  if (process.platform === "win32") {
    const { execFile } = await import("node:child_process");
    await new Promise<void>((resolve) => {
      execFile("taskkill", ["/PID", String(pid), "/T", "/F"], () => resolve());
    });
  } else {
    serverProcess.kill("SIGTERM");
  }
}
