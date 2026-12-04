"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { AvailabilityStatus, DayOfWeek } from "@/lib/kronos/types";
import {
  api,
  useApi,
  type AvailabilitySlotDTO,
  type PeriodDTO,
  type TeacherDTO,
} from "@/components/kronos/api";
import {
  AvailabilityGrid,
  AvailabilityLegend,
  STATUS_LABEL,
  STATUS_ORDER,
} from "@/components/kronos/availability-grid";
import { DAY_ORDER } from "@/components/kronos/scheduler-client";
import { Button, EmptyState, Skeleton, useToast } from "@/components/kronos/ui";
import { cn } from "@/components/kronos/utils";

export default function DisponibilidadePage() {
  const params = useParams<{ id: string }>();
  const teacherId = params.id;
  const teachersQuery = useApi<TeacherDTO[]>("/api/teachers");
  const periodsQuery = useApi<PeriodDTO[]>("/api/periods");
  const slotsQuery = useApi<AvailabilitySlotDTO[]>(
    teacherId ? `/api/teachers/${teacherId}/availability` : null,
  );
  const toast = useToast();

  const teacher = teachersQuery.data?.find((t) => t.id === teacherId);
  const lessonsCount = Math.max(
    6,
    ...(periodsQuery.data?.map((p) => p.lessonsCount) ?? [6]),
  );

  const stored = useMemo(() => {
    const map: Record<string, AvailabilityStatus> = {};
    for (const slot of slotsQuery.data ?? []) {
      map[`${slot.dayOfWeek}-${slot.lessonNumber}`] = slot.status;
    }
    return map;
  }, [slotsQuery.data]);

  const [draft, setDraft] = useState<Record<string, AvailabilityStatus> | null>(null);
  const [brush, setBrush] = useState<AvailabilityStatus>("AVAILABLE");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!slotsQuery.loading) setDraft({ ...stored });
  }, [slotsQuery.loading, stored]);

  const ready =
    !teachersQuery.loading &&
    !periodsQuery.loading &&
    !slotsQuery.loading &&
    draft !== null;

  if (teachersQuery.error || periodsQuery.error || slotsQuery.error) {
    return (
      <div className="flex flex-col gap-6 py-6">
        <Skeleton className="h-5 w-40" />
        <EmptyState
          title="Não foi possível carregar a disponibilidade"
          description={teachersQuery.error ?? periodsQuery.error ?? slotsQuery.error ?? ""}
          action={
            <Link href="/admin/docentes">
              <Button variant="secondary">Ver docentes</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-[320px] w-full" />
      </div>
    );
  }

  if (!teacher) {
    return (
      <EmptyState
        title="Docente não encontrado"
        description="O registro pode ter sido excluído. Volte para a lista de docentes."
        action={
          <Link href="/admin/docentes">
            <Button variant="secondary">Ver docentes</Button>
          </Link>
        }
      />
    );
  }

  const totalSlots = DAY_ORDER.length * lessonsCount;
  let availableCount = 0;
  if (draft) {
    for (const day of DAY_ORDER) {
      for (let lesson = 1; lesson <= lessonsCount; lesson += 1) {
        if ((draft[`${day}-${lesson}`] ?? "UNAVAILABLE") === "AVAILABLE") {
          availableCount += 1;
        }
      }
    }
  }

  function isDirty(): boolean {
    return JSON.stringify(draft) !== JSON.stringify(stored);
  }

  function fillAll(status: AvailabilityStatus) {
    const next: Record<string, AvailabilityStatus> = {};
    for (const day of DAY_ORDER) {
      for (let lesson = 1; lesson <= lessonsCount; lesson += 1) {
        next[`${day}-${lesson}`] = status;
      }
    }
    setDraft(next);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    const slots = Object.entries(draft)
      .filter(([, status]) => status !== "UNAVAILABLE")
      .map(([key, status]) => {
        const [day, lesson] = key.split("-").map(Number);
        return { dayOfWeek: day as DayOfWeek, lessonNumber: lesson, status };
      });
    try {
      await api.put(`/api/teachers/${teacherId}/availability`, { slots });
      toast.push({
        tone: "success",
        title: "Disponibilidade salva",
        description: `${availableCount} de ${totalSlots} horários livres na semana.`,
      });
      slotsQuery.refetch();
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível salvar a grade",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setDraft({ ...stored });
  }

  return (
    <div className="flex flex-col gap-6 pb-28">
      <div>
        <Link
          href="/admin/docentes"
          className="text-caption text-fog underline decoration-graphite underline-offset-4 transition-colors hover:text-mist focus-visible:outline-none"
        >
          ← Docentes
        </Link>
        <h1 className="mt-2 text-subheading font-medium text-paper">
          Disponibilidade — {teacher.name}
        </h1>
        <p className="num-tabular mt-1 text-body-sm text-fog">
          {availableCount} de {totalSlots} horários livres ·{" "}
          {teacher.email ?? "sem e-mail"}
        </p>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="radiogroup"
          aria-label="Status para pintar na grade"
          className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-graphite bg-white/[0.02] p-1"
        >
          {STATUS_ORDER.map((status) => (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={brush === status}
              onClick={() => setBrush(status)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-caption transition-colors focus-visible:outline-none",
                brush === status
                  ? "bg-obsidian text-paper shadow-card"
                  : "text-fog hover:text-mist",
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  status === "AVAILABLE" && "bg-pulse-green",
                  status === "UNAVAILABLE" && "bg-smoke",
                  status === "BUSY" && "bg-coral-red",
                  status === "RESTRICTED" && "bg-iris-violet",
                )}
                aria-hidden
              />
              {STATUS_LABEL[status]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => fillAll("AVAILABLE")}>
            Tudo disponível
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDraft({})}>
            Limpar semana
          </Button>
        </div>
      </div>

      <p className="max-w-2xl text-caption text-ash">
        Clique ou arraste para pintar com o status selecionado. Os cabeçalhos de
        dia e de aula aplicam o status à linha ou coluna inteira. Ausência de
        registro conta como indisponível.
      </p>

      <AvailabilityGrid
        lessonsCount={lessonsCount}
        value={draft ?? {}}
        brush={brush}
        onChange={setDraft}
      />

      <AvailabilityLegend />

      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 transition-transform duration-200 lg:left-60",
          isDirty() ? "translate-y-0" : "translate-y-full",
        )}
        aria-hidden={!isDirty()}
      >
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-4 rounded-t-xl border border-b-0 border-graphite bg-carbon px-5 py-3.5 shadow-elevated">
          <p className="text-body-sm text-mist" aria-live="polite">
            Alterações não salvas
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={discard}>
              Descartar
            </Button>
            <Button variant="primary" loading={saving} onClick={save}>
              Salvar grade
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
