"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  IconBook,
  IconCalendar,
  IconClock,
  IconFile,
  IconGrid,
  IconLayers,
  IconLogout,
  IconMenu,
  IconUsers,
  IconWand,
  IconX,
} from "./icons";
import { hydrateStore } from "./store";
import { ToastProvider } from "./ui";
import { cn } from "./utils";

function BrandGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={18}
      height={18}
      aria-hidden
      className={className}
    >
      <rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#161718" stroke="#383b3f" strokeWidth="1" />
      <path d="M6 4.5v11M6 10l5.5-5.5M7.8 8.2 14 15.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="6" r="1.6" fill="#e4f222" />
    </svg>
  );
}

const NAV: Array<{ heading: string; items: Array<{ href: string; label: string; icon: ReactNode }> }> = [
  {
    heading: "Visão geral",
    items: [{ href: "/admin", label: "Dashboard", icon: <IconGrid /> }],
  },
  {
    heading: "Modelo acadêmico",
    items: [
      { href: "/admin/cursos", label: "Cursos", icon: <IconBook /> },
      { href: "/admin/turmas", label: "Turmas", icon: <IconLayers /> },
      { href: "/admin/periodos", label: "Períodos", icon: <IconCalendar /> },
      { href: "/admin/disciplinas", label: "Disciplinas", icon: <IconFile /> },
      { href: "/admin/docentes", label: "Docentes", icon: <IconUsers /> },
    ],
  },
  {
    heading: "Horários",
    items: [
      { href: "/admin/gerar", label: "Gerar horário", icon: <IconWand /> },
      { href: "/admin/horarios", label: "Horários salvos", icon: <IconClock /> },
    ],
  },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegação administrativa" className="flex-1 overflow-y-auto px-3 pb-4">
      {NAV.map((section) => (
        <div key={section.heading}>
          <p className="mb-1.5 mt-5 px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-ash first:mt-2">
            {section.heading}
          </p>
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/admin" && pathname.startsWith(item.href));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors focus-visible:outline-none",
                      active
                        ? "bg-white/[0.07] text-paper"
                        : "text-fog hover:bg-white/[0.04] hover:text-paper",
                    )}
                  >
                    <span className="shrink-0 [&_svg]:size-4">{item.icon}</span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter() {
  const router = useRouter();
  const [username, setUsername] = useState("…");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated: boolean; username?: string } | null) => {
        if (active && data?.username) setUsername(data.username);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    setLeaving(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // segue para login mesmo sem resposta
    }
    router.replace("/login");
  }

  return (
    <div className="border-t border-graphite p-3">
      <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-caption font-medium text-mist" aria-hidden>
          {username.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] text-mist">{username}</span>
        <button
          type="button"
          onClick={logout}
          disabled={leaving}
          title="Encerrar sessão"
          aria-label="Encerrar sessão"
          className="flex size-7 items-center justify-center rounded-md text-fog transition-colors hover:bg-white/[0.06] hover:text-paper focus-visible:outline-none disabled:opacity-40"
        >
          <IconLogout />
        </button>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    hydrateStore();
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  return (
    <ToastProvider>
      <div className="flex min-h-dvh">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-graphite bg-carbon lg:flex">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-4 pt-5 text-[15px] font-medium tracking-[-0.01em] text-paper"
          >
            <BrandGlyph />
            KRONOS
            <span className="sr-only">— página inicial</span>
          </Link>
          <NavLinks />
          <SidebarFooter />
        </aside>

        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-graphite bg-void/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2 text-[15px] font-medium text-paper">
            <BrandGlyph />
            KRONOS
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menu de navegação"
            aria-expanded={drawerOpen}
            className="flex size-9 items-center justify-center rounded-md text-mist transition-colors hover:bg-white/[0.05] focus-visible:outline-none"
          >
            <IconMenu />
          </button>
        </header>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/70"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
            <aside className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-graphite bg-carbon">
              <div className="flex items-center justify-between px-4 pt-5">
                <span className="flex items-center gap-2 text-[15px] font-medium text-paper">
                  <BrandGlyph />
                  KRONOS
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar menu"
                  className="flex size-8 items-center justify-center rounded-md text-fog hover:bg-white/[0.05] hover:text-paper focus-visible:outline-none"
                >
                  <IconX />
                </button>
              </div>
              <NavLinks onNavigate={() => setDrawerOpen(false)} />
              <SidebarFooter />
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 lg:pl-60">
          <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
            {children}
          </div>
        </main>
      </div>
    </ToastProvider>
  );
}
