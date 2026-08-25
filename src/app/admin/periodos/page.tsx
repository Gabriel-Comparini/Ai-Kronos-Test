"use client";

import { useEffect, useState } from "react";
import { actions, useKronosReady, usePeriods } from "@/components/kronos/store";
import { Button, PageHeader, Skeleton, useToast } from "@/components/kronos/ui";
import { cn } from "@/components/kronos/utils";

export default function PeriodosPage() {
  const ready = useKronosReady();
  const periods = usePeriods();
  const toast = useToast();
  const [drafts, setDrafts] = useState<Record<string, { name: string; lessonsCount: string }>>({});

  useEffect(() => {
    if (!ready) return;
    setDrafts((prev) => {
      const next: typeof prev = {};
      for (const period of periods) {
        next[period.id] =
          prev[period.id] ?? {
            name: period.name,
            lessonsCount: String(period.lessonsCount),
          };
      }
      return next;
    });
  }, [ready, periods]);

  function dirty(periodId: string): boolean {
    const draft = drafts[periodId];
    const period = periods.find((p) => p.id === periodId);
    if (!draft || !period) return false;
    return (
      draft.name !== period.name ||
      String(period.lessonsCount) !== draft.lessonsCount
    );
  }

  function save(periodId: string) {
    const draft = drafts[periodId];
    if (!draft) return;
    const lessonsCount = Math.min(12, Math.max(1, Number(draft.lessonsCount)));
    if (!draft.name.trim() || Number.isNaN(lessonsCount)) return;
    actions.updatePeriod(periodId, { name: draft.name.trim(), lessonsCount });
    toast.push({
      tone: "success",
      title: "Período atualizado",
      description: `As grades deste período passam a considerar ${lessonsCount} aulas por dia.`,
    });
  }

  if (!ready) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-[420px] max-w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Períodos"
        description="Defina quantas aulas cada período tem por dia. A quantidade configura o limite das grades e da geração automática."
      />

      <div className="overflow-hidden rounded-xl bg-carbon shadow-card">
        <ul>
          {periods.map((period, index) => {
            const draft = drafts[period.id];
            return (
              <li
                key={period.id}
                className={cn(
                  "flex flex-col gap-4 p-5 sm:flex-row sm:items-end",
                  index > 0 && "border-t border-graphite/60",
                )}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row">
                  <div className="sm:w-52">
                    <label
                      htmlFor={`nome-${period.id}`}
                      className="mb-1.5 block text-[13px] text-paper"
                    >
                      Nome
                    </label>
                    <input
                      id={`nome-${period.id}`}
                      value={draft?.name ?? ""}
                      onChange={(e) =>
                        setDrafts((d) => ({
                          ...d,
                          [period.id]: {
                            name: e.target.value,
                            lessonsCount: d[period.id]?.lessonsCount ?? String(period.lessonsCount),
                          },
                        }))
                      }
                      className="w-full rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[14px] text-paper transition-colors hover:border-white/[0.14] focus:border-mist focus:ring-1 focus:ring-mist/30 focus-visible:outline-none"
                    />
                  </div>
                  <div className="w-full sm:w-40">
                    <label
                      htmlFor={`aulas-${period.id}`}
                      className="mb-1.5 block text-[13px] text-paper"
                    >
                      Aulas por dia
                    </label>
                    <input
                      id={`aulas-${period.id}`}
                      type="number"
                      min={1}
                      max={12}
                      value={draft?.lessonsCount ?? ""}
                      onChange={(e) =>
                        setDrafts((d) => ({
                          ...d,
                          [period.id]: {
                            name: d[period.id]?.name ?? period.name,
                            lessonsCount: e.target.value,
                          },
                        }))
                      }
                      className="num-tabular w-full rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[14px] text-paper transition-colors hover:border-white/[0.14] focus:border-mist focus:ring-1 focus:ring-mist/30 focus-visible:outline-none"
                    />
                  </div>
                </div>
                <Button
                  variant={dirty(period.id) ? "primary" : "secondary"}
                  disabled={!dirty(period.id)}
                  onClick={() => save(period.id)}
                >
                  Salvar período
                </Button>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="max-w-xl text-caption text-ash">
        Alterar a quantidade de aulas afeta apenas as novas gerações. Grades já
        salvas mantêm suas alocações até serem ajustadas manualmente.
      </p>
    </div>
  );
}
