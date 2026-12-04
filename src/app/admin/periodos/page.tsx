"use client";

import { useEffect, useState } from "react";
import { api, useApi, type PeriodDTO } from "@/components/kronos/api";
import { IconPlus, IconTrash } from "@/components/kronos/icons";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormControl,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  useToast,
} from "@/components/kronos/ui";
import { cn } from "@/components/kronos/utils";

const DEFAULT_PERIODS = [
  { number: 1, name: "Matutino", lessonsCount: 6 },
  { number: 2, name: "Vespertino", lessonsCount: 6 },
  { number: 3, name: "Noturno", lessonsCount: 6 },
] as const;

export default function PeriodosPage() {
  const { data, loading, error, refetch } = useApi<PeriodDTO[]>("/api/periods");
  const toast = useToast();
  const periods = data ?? [];
  const [drafts, setDrafts] = useState<Record<string, { name: string; lessonsCount: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [creatingDefaults, setCreatingDefaults] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newNumber, setNewNumber] = useState("1");
  const [newName, setNewName] = useState("");
  const [newLessons, setNewLessons] = useState("6");
  const [creatingNow, setCreatingNow] = useState(false);

  const [deleting, setDeleting] = useState<PeriodDTO | null>(null);
  const [deletingNow, setDeletingNow] = useState(false);

  useEffect(() => {
    if (!data) return;
    setDrafts((prev) => {
      const next: typeof prev = {};
      for (const period of data) {
        next[period.id] =
          prev[period.id] ?? {
            name: period.name,
            lessonsCount: String(period.lessonsCount),
          };
      }
      return next;
    });
  }, [data]);

  function dirty(period: PeriodDTO): boolean {
    const draft = drafts[period.id];
    if (!draft) return false;
    return (
      draft.name !== period.name ||
      String(period.lessonsCount) !== draft.lessonsCount
    );
  }

  function openCreateModal() {
    const used = new Set(periods.map((p) => p.number));
    const nextNumber = [1, 2, 3, 4, 5, 6].find((n) => !used.has(n)) ?? 1;
    setNewNumber(String(nextNumber));
    setNewName("");
    setNewLessons("6");
    setCreateOpen(true);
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

  async function createPeriod() {
    const number = Number(newNumber);
    const lessonsCount = Number(newLessons);
    if (!newName.trim() || Number.isNaN(number) || number < 1 || number > 6) {
      toast.push({ tone: "error", title: "Informe número (1-6) e nome válidos." });
      return;
    }
    if (Number.isNaN(lessonsCount) || lessonsCount < 1 || lessonsCount > 12) {
      toast.push({ tone: "error", title: "Aulas por dia deve ficar entre 1 e 12." });
      return;
    }
    setCreatingNow(true);
    try {
      await api.post("/api/periods", {
        number,
        name: newName.trim(),
        lessonsCount,
      });
      toast.push({ tone: "success", title: "Período criado" });
      setCreateOpen(false);
      refetch();
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível criar o período",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCreatingNow(false);
    }
  }

  async function createDefaultPeriods() {
    setCreatingDefaults(true);
    try {
      for (const preset of DEFAULT_PERIODS) {
        await api.post("/api/periods", preset);
      }
      toast.push({
        tone: "success",
        title: "Períodos padrão criados",
        description: "Matutino, Vespertino e Noturno configurados com 6 aulas/dia.",
      });
      refetch();
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível criar os períodos padrão",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCreatingDefaults(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingNow(true);
    try {
      await api.del(`/api/periods/${deleting.id}`);
      toast.push({ tone: "info", title: "Período excluído" });
      setDeleting(null);
      refetch();
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível excluir",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setDeletingNow(false);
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
        actions={
          <Button variant="primary" onClick={openCreateModal}>
            <IconPlus />
            Novo período
          </Button>
        }
      />

      {periods.length === 0 ? (
        <div className="rounded-xl bg-carbon shadow-card">
          <EmptyState
            title="Nenhum período cadastrado"
            description="Cadastre os períodos letivos da escola (ex.: Matutino, Vespertino, Noturno) antes de criar turmas."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="primary"
                  loading={creatingDefaults}
                  onClick={createDefaultPeriods}
                >
                  Criar períodos padrão (6 aulas)
                </Button>
                <Button variant="secondary" onClick={openCreateModal}>
                  <IconPlus />
                  Personalizar
                </Button>
              </div>
            }
          />
        </div>
      ) : (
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
                  <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-end">
                    <div className="w-16 shrink-0">
                      <span className="mb-1.5 block text-[13px] text-fog">Nº</span>
                      <div className="num-tabular flex h-[38px] items-center rounded-md border border-white/[0.06] bg-white/[0.01] px-3 font-mono text-[14px] text-mist">
                        {period.number}
                      </div>
                    </div>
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
                  <div className="flex items-center gap-2">
                    <Button
                      variant={dirty(period) ? "primary" : "secondary"}
                      disabled={!dirty(period)}
                      loading={savingId === period.id}
                      onClick={() => save(period)}
                    >
                      Salvar período
                    </Button>
                    <IconButton
                      label={`Excluir período ${period.name}`}
                      tone="danger"
                      onClick={() => setDeleting(period)}
                    >
                      <IconTrash />
                    </IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="max-w-xl text-caption text-ash">
        Alterar a quantidade de aulas afeta apenas as novas gerações. Grades já
        salvas mantêm suas alocações até serem ajustadas manualmente.
      </p>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Novo período"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button variant="primary" loading={creatingNow} onClick={createPeriod}>
              Criar período
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <FormControl label="Número do período" required hint="De 1 a 6 (identificador único).">
            {(ids) => (
              <Input
                id={ids.fieldId}
                type="number"
                min={1}
                max={6}
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
              />
            )}
          </FormControl>
          <FormControl label="Nome do período" required>
            {(ids) => (
              <Input
                id={ids.fieldId}
                placeholder="Matutino"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            )}
          </FormControl>
          <FormControl label="Aulas por dia" required hint="Entre 1 e 12 aulas.">
            {(ids) => (
              <Input
                id={ids.fieldId}
                type="number"
                min={1}
                max={12}
                value={newLessons}
                onChange={(e) => setNewLessons(e.target.value)}
              />
            )}
          </FormControl>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Excluir período"
        message={
          deleting
            ? `Excluir o período "${deleting.name}"? Períodos vinculados a turmas ou horários salvos não podem ser removidos.`
            : ""
        }
        loading={deletingNow}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
