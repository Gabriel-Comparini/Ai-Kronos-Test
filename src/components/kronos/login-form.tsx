"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, FormControl, Input } from "./ui";
import { IconAlert } from "./icons";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        router.replace("/admin");
        return;
      }
      let message = "Credenciais inválidas.";
      try {
        const data = (await res.json()) as {
          error?: { message?: string };
        };
        if (data.error?.message) message = data.error.message;
      } catch {
        // mantém mensagem padrão
      }
      setError(message);
      setLoading(false);
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm animate-rise">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <svg viewBox="0 0 20 20" width={28} height={28} aria-hidden>
            <rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#161718" stroke="#383b3f" />
            <path d="M6 4.5v11M6 10l5.5-5.5M7.8 8.2 14 15.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="14" cy="6" r="1.6" fill="#e4f222" />
          </svg>
          <div>
            <h1 className="text-subheading font-medium text-paper">KRONOS</h1>
            <p className="mt-1 text-body-sm text-fog">
              Acesso administrativo único
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-carbon p-6 shadow-card"
          noValidate
        >
          <div className="grid gap-4">
            <FormControl label="Usuário" required>
              {(ids) => (
                <Input
                  id={ids.fieldId}
                  name="username"
                  autoComplete="username"
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              )}
            </FormControl>
            <FormControl label="Senha" required>
              {(ids) => (
                <Input
                  id={ids.fieldId}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}
            </FormControl>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-md bg-coral-red/[0.08] px-3 py-2.5 text-[13px] text-mist"
            >
              <IconAlert width={14} height={14} className="mt-0.5 shrink-0 text-coral-red" />
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="mt-6 w-full"
          >
            Entrar
          </Button>
        </form>

        <p className="mt-6 text-center text-caption text-ash">
          <Link
            href="/"
            className="underline decoration-graphite underline-offset-4 transition-colors hover:text-mist focus-visible:outline-none"
          >
            Voltar para a página inicial
          </Link>
        </p>
      </div>
    </main>
  );
}
