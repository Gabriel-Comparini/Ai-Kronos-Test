import Link from "next/link";

const HERO_GRID_CELLS: Array<{ day: number; lesson: number; subject?: string; teacher?: string; conflict?: boolean }> = [
  { day: 1, lesson: 1, subject: "Programação I", teacher: "Ana Ribeiro" },
  { day: 1, lesson: 2, subject: "Programação I", teacher: "Ana Ribeiro" },
  { day: 1, lesson: 3 },
  { day: 2, lesson: 1, subject: "Matemática", teacher: "Carla Dias" },
  { day: 2, lesson: 2, subject: "Banco de Dados", teacher: "Bruno Campos", conflict: true },
  { day: 2, lesson: 3, subject: "Redes", teacher: "Bruno Campos" },
];

function MiniGrid() {
  return (
    <div className="overflow-hidden rounded-xl bg-carbon shadow-card">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">
          Exemplo de grade semanal gerada pelo KRONOS, com um conflito destacado
        </caption>
        <thead>
          <tr>
            <th scope="col" className="w-10 border-b border-graphite px-2 py-2.5 text-center text-[11px] font-medium text-ash">
              Aula
            </th>
            {["Seg", "Ter"].map((day) => (
              <th key={day} scope="col" className="border-b border-l border-graphite px-2 py-2.5 text-[13px] font-medium text-paper">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3].map((lesson) => (
            <tr key={lesson}>
              <th scope="row" className="num-tabular border-b border-graphite px-2 py-1.5 text-center text-[11px] text-fog">
                {lesson}ª
              </th>
              {[1, 2].map((day) => {
                const cell = HERO_GRID_CELLS.find(
                  (c) => c.day === day && c.lesson === lesson,
                );
                return (
                  <td key={day} className="border-b border-l border-graphite p-1 align-top">
                    {cell?.subject ? (
                      <div
                        className={
                          cell.conflict
                            ? "min-h-[44px] rounded-md bg-coral-red/[0.14] p-2"
                            : "min-h-[44px] rounded-md bg-white/[0.04] p-2"
                        }
                      >
                        <p className="text-[12px] font-medium leading-tight text-paper">
                          {cell.subject}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] leading-tight text-fog">
                          {cell.teacher}
                        </p>
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex items-center gap-2 border-t border-graphite bg-coral-red/[0.06] px-3 py-2.5 text-[12px] text-mist">
        <span className="size-1.5 shrink-0 rounded-full bg-coral-red" aria-hidden />
        Bruno Campos está em duas turmas ao mesmo tempo — o KRONOS bloqueia e sugere outro horário.
      </p>
    </div>
  );
}

function AvailabilityStrip() {
  const statuses: Array<"AVAILABLE" | "UNAVAILABLE" | "BUSY" | "RESTRICTED"> = [
    "AVAILABLE", "AVAILABLE", "UNAVAILABLE", "AVAILABLE",
    "BUSY", "AVAILABLE", "RESTRICTED", "AVAILABLE",
    "AVAILABLE", "AVAILABLE", "AVAILABLE", "UNAVAILABLE",
    "RESTRICTED", "AVAILABLE", "BUSY", "AVAILABLE",
  ];
  const tone: Record<string, string> = {
    AVAILABLE: "bg-pulse-green/[0.35]",
    UNAVAILABLE: "bg-white/[0.07]",
    BUSY: "bg-coral-red/[0.4]",
    RESTRICTED: "bg-iris-violet/[0.45]",
  };
  return (
    <div className="overflow-hidden rounded-xl bg-carbon p-4 shadow-card">
      <p className="mb-3 text-[13px] font-medium text-paper">Ana Ribeiro — semana</p>
      <div className="grid grid-cols-8 gap-1" aria-hidden>
        {statuses.map((status, index) => (
          <span key={index} className={`h-7 rounded-md ${tone[status]}`} />
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fog">
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-pulse-green" aria-hidden />Disponível</span>
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-coral-red" aria-hidden />Ocupado</span>
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-iris-violet" aria-hidden />Restrito</span>
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-white/20" aria-hidden />Indisponível</span>
      </p>
    </div>
  );
}

function ConflictSnippet() {
  return (
    <div className="rounded-xl bg-carbon p-4 shadow-card">
      <div className="rounded-lg border border-coral-red/25 bg-coral-red/[0.06] p-3.5">
        <p className="text-[13px] font-medium text-paper">Docente fora da disponibilidade</p>
        <p className="mt-1 text-body-sm text-mist">
          Carla Dias possui restrição registrada em Sábado, 2ª aula (aula de Matemática).
        </p>
        <p className="mt-2 text-caption text-fog">
          <span className="text-ash">Sugestão: </span>
          mova para Sexta-feira, 2ª aula — livre para a docente e para a turma.
        </p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-6 py-5">
        <span className="flex items-center gap-2.5 text-[16px] font-medium tracking-[-0.01em] text-paper">
          <svg viewBox="0 0 20 20" width={20} height={20} aria-hidden>
            <rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#161718" stroke="#383b3f" />
            <path d="M6 4.5v11M6 10l5.5-5.5M7.8 8.2 14 15.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="14" cy="6" r="1.6" fill="#e4f222" />
          </svg>
          KRONOS
        </span>
        <nav aria-label="Navegação principal">
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-full bg-paper px-4 text-[13px] font-medium text-void transition-colors hover:bg-bone focus-visible:outline-none"
          >
            Entrar
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto w-full max-w-[1200px] px-6 pb-24 pt-16 sm:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div className="animate-rise">
              <h1 className="text-heading-sm font-medium tracking-[-0.02em] text-paper sm:text-[44px] lg:text-heading-lg">
                Horários da escola,
                <br />
                sem conflito.
              </h1>
              <p className="mt-6 max-w-lg text-body-lg text-fog">
                O KRONOS monta a grade da ETEC Bento Quirino a partir da
                disponibilidade real de cada docente, valida restrições e entrega
                o resultado pronto para imprimir.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-acid-lime px-4 text-[14px] font-medium text-void transition-[filter] hover:brightness-95 focus-visible:outline-none"
                >
                  Acessar o sistema
                </Link>
                <a
                  href="#como-funciona"
                  className="text-body-sm text-mist underline decoration-graphite underline-offset-4 transition-colors hover:decoration-mist focus-visible:outline-none"
                >
                  Ver como funciona
                </a>
              </div>
            </div>
            <div className="animate-rise [animation-delay:120ms]">
              <MiniGrid />
            </div>
          </div>
        </section>

        <section id="como-funciona" className="mx-auto w-full max-w-[1200px] scroll-mt-16 px-6 py-24">
          <h2 className="max-w-xl text-heading-sm font-medium tracking-[-0.02em] text-paper">
            Do cadastro ao PDF em quatro passos
          </h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {[
              {
                step: "Validar",
                text: "Pré-checagem aponta disciplinas sem docente e cargas impossíveis antes de qualquer alocação.",
              },
              {
                step: "Gerar",
                text: "O gerador distribui as aulas da semana respeitando períodos, cargas e disponibilidade.",
              },
              {
                step: "Ajustar",
                text: "Arraste aulas na grade: todo movimento passa pelas mesmas regras do gerador.",
              },
              {
                step: "Exportar",
                text: "Salve versões e baixe o horário em PDF por turma, período, docente ou completo.",
              },
            ].map((item, index) => (
              <li key={item.step} className="relative">
                <p className="num-tabular font-mono text-caption text-fog">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-2 text-body-lg font-semibold text-paper">{item.step}</h3>
                <p className="mt-2 text-body-sm text-fog">{item.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto w-full max-w-[1200px] space-y-24 px-6 pb-32">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="text-subheading font-medium text-paper">
                Restrições respeitadas por padrão
              </h2>
              <p className="mt-4 max-w-md text-body-sm text-fog">
                Cada docente tem uma grade de disponibilidade editável em massa.
                Ausência de registro significa indisponível — nenhuma aula é
                encaixada onde o professor não pode estar.
              </p>
            </div>
            <AvailabilityStrip />
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="lg:order-2">
              <h2 className="text-subheading font-medium text-paper">
                Conflitos explicados, não escondidos
              </h2>
              <p className="mt-4 max-w-md text-body-sm text-fog">
                Quando algo impede uma alocação, o KRONOS mostra o problema, a
                causa, quem está envolvido e uma sugestão concreta de correção.
              </p>
            </div>
            <div className="lg:order-1">
              <ConflictSnippet />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-graphite">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-6 py-8 text-caption text-ash sm:flex-row sm:items-center sm:justify-between">
          <p>KRONOS — Sistema de horários · ETEC Bento Quirino</p>
          <Link href="/login" className="text-mist transition-colors hover:text-paper focus-visible:outline-none">
            Acesso administrativo
          </Link>
        </div>
      </footer>
    </div>
  );
}
