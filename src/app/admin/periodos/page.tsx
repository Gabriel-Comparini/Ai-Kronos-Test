"use client";

import { useEffect, useState } from "react";
import { api, useApi, type PeriodDTO } from "@/components/kronos/api";
import { Button, ErrorState, PageHeader, Skeleton, useToast } from "@/components/kronos/ui";
import { cn } from "@/components/kronos/utils";

export default function PeriodosPage() {
  const { data, loading, error, refetch } = useApi<PeriodDTO[]>("/api/periods");
  const toast = useToast();
  const periods = data ?? [];
  const [drafts, setDrafts] = useState<Record<string, { name: string; lessonsCount: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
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
  }, [data, periods]);

  function dirty(period: PeriodDTO): boolean {
    const draft = drafts[period.id];
    if (!draft) return false;
    return (
      draft.name !== period.name ||
      String(period.lessonsCount) !== draft.lessonsCount
    );
  }

  async function save(period: PeriodDTO) {
    const draft = drafts[period.id];
    if (!draft) return;
    const lessonsCount = Math.min(12, Math.max(1, Number(draft.lessonsCount)));
    if (!draft.name.trim() || Number.isNaN(lessonsCount)) return;
    setSavingId(period.id);
    try {
      await api.patch(`/api/periods/${period.id}`, {
        name: draft.name.trim(),
        lessonsCount,
      });
      toast.push({
        tone: "success",
        title: "Período atualizado",
        description: `As grades deste período passam a considerar ${lessonsCount} aulas por dia.`,
      });
      refetch();
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível salvar o período",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-[420px] max-w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Períodos" />
        <ErrorState description={error} onRetry={refetch} />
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
                            lessonsCount:
                              d[period.id]?.lessonsCount ?? String(period.lessonsCount),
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
                  variant={dirty(period) ? "primary" : "secondary"}
                  disabled={!dirty(period)}
                  loading={savingId === period.id}
                  onClick={() => save(period)}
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
