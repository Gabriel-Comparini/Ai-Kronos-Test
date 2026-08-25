"use client";

import Link from "next/link";
import { useState } from "react";
import type { ScheduleRecord } from "@/components/kronos/seed";
import {
  actions,
  useKronosReady,
  useSchedules,
} from "@/components/kronos/store";
import { IconArchive, IconChevronRight, IconTrash, IconWand } from "@/components/kronos/icons";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
  Skeleton,
  useToast,
} from "@/components/kronos/ui";
import { formatDateTime } from "@/components/kronos/utils";

function statusBadge(schedule: ScheduleRecord) {
  if (schedule.status === "ACTIVE") return <Badge tone="green">Ativo</Badge>;
  if (schedule.status === "ARCHIVED") return <Badge tone="neutral">Arquivado</Badge>;
  return <Badge tone="violet">Rascunho</Badge>;
}

export default function HorariosPage() {
  const ready = useKronosReady();
  const schedules = useSchedules();
  const toast = useToast();
  const [deleting, setDeleting] = useState<ScheduleRecord | null>(null);

  if (!ready) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-[380px] max-w-full" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Horários salvos"
        description="Cada salvamento cria uma nova versão — nada é sobrescrito silenciosamente."
        actions={
          <Link href="/admin/gerar" tabIndex={-1}>
            <Button variant="primary">
              <IconWand />
              Gerar novo horário
            </Button>
          </Link>
        }
      />

      {schedules.length === 0 ? (
        <div className="rounded-xl bg-carbon shadow-card">
          <EmptyState
            icon={<IconWand />}
            title="Nenhum horário salvo"
            description="Gere o primeiro horário da escola ou aguarde: aqui aparecerão todas as versões salvas."
            action={
              <Link href="/admin/gerar">
                <Button variant="primary">
                  <IconWand />
                  Gerar agora
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="overflow-hidden rounded-xl bg-carbon shadow-card">
          {schedules.map((schedule) => (
            <li
              key={schedule.id}
              className="border-b border-graphite/60 last:border-b-0"
            >
              <div className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02]">
                <Link
                  href={`/admin/horarios/${schedule.id}`}
                  className="min-w-0 flex-1 focus-visible:outline-none"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[14px] font-medium text-paper">
                      {schedule.name}
                    </span>
                    {statusBadge(schedule)}
                  </span>
                  <span className="num-tabular mt-0.5 block text-caption text-fog">
                    v{schedule.version} · {schedule.entries.length} alocações ·
                    atualizado em {formatDateTime(schedule.updatedAt)}
                  </span>
                </Link>
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconButton
                    label={
                      schedule.status === "ARCHIVED" ? "Reativar" : "Arquivar"
                    }
                    onClick={() =>
                      actions.setScheduleStatus(
                        schedule.id,
                        schedule.status === "ARCHIVED" ? "DRAFT" : "ARCHIVED",
                      )
                    }
                  >
                    <IconArchive />
                  </IconButton>
                  <IconButton
                    label="Excluir"
                    tone="danger"
                    onClick={() => setDeleting(schedule)}
                  >
                    <IconTrash />
                  </IconButton>
                  <Link
                    href={`/admin/horarios/${schedule.id}`}
                    aria-label={`Abrir ${schedule.name}`}
                    title="Abrir"
                    className="flex size-7 items-center justify-center rounded-md text-fog transition-colors hover:bg-white/[0.06] hover:text-paper focus-visible:outline-none"
                  >
                    <IconChevronRight />
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Excluir horário"
        message={
          deleting
            ? `Excluir "${deleting.name}" (v${deleting.version}) e todas as suas ${deleting.entries.length} alocações? Esta ação não pode ser desfeita.`
            : ""
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            actions.removeSchedule(deleting.id);
            toast.push({ tone: "info", title: "Horário excluído" });
          }
          setDeleting(null);
        }}
      />
    </div>
  );
}
