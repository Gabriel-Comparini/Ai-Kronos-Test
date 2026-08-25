"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { AvailabilityStatus } from "@/lib/kronos/types";
import {
  AvailabilityGrid,
  AvailabilityLegend,
  STATUS_LABEL,
  STATUS_ORDER,
} from "@/components/kronos/availability-grid";
import {
  actions,
  useAvailability,
  useKronosReady,
  usePeriods,
  useTeachers,
} from "@/components/kronos/store";
import { DAY_ORDER } from "@/components/kronos/scheduler-client";
import { Button, EmptyState, Skeleton, useToast } from "@/components/kronos/ui";
import { cn } from "@/components/kronos/utils";

export default function DisponibilidadePage() {
  const params = useParams<{ id: string }>();
  const teacherId = params.id;
  const ready = useKronosReady();
  const teachers = useTeachers();
  const periods = usePeriods();
  const availability = useAvailability();
  const toast = useToast();

  const teacher = teachers.find((t) => t.id === teacherId);
  const stored = availability[teacherId] ?? {};
  const lessonsCount = periods[0]?.lessonsCount ?? 6;

  const [draft, setDraft] = useState<Record<string, AvailabilityStatus>>({});
  const [brush, setBrush] = useState<AvailabilityStatus>("AVAILABLE");

  useEffect(() => {
    if (ready) setDraft({ ...stored });
  }, [ready, teacherId]);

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
  for (const day of DAY_ORDER) {
    for (let lesson = 1; lesson <= lessonsCount; lesson += 1) {
      if ((draft[`${day}-${lesson}`] ?? "UNAVAILABLE") === "AVAILABLE") {
        availableCount += 1;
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

  function save() {
    actions.setAvailability(teacherId, draft);
    toast.push({
      tone: "success",
      title: "Disponibilidade salva",
      description: `${availableCount} de ${totalSlots} horários livres na semana.`,
    });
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
        <p className="mt-1 text-body-sm text-fog num-tabular">
          {availableCount} de {totalSlots} horários livres ·{" "}
          {teacher.email ?? "sem e-mail"}
        </p>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="radiogroup"
          aria-label="Status para pintar na grade"
          className="flex w-fit gap-1 rounded-lg border border-graphite bg-white/[0.02] p-1"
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
        value={draft}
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
            <Button variant="primary" onClick={save}>
              Salvar grade
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
