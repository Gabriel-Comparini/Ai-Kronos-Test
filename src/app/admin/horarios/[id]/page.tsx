"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type {
  ConflictItem,
  DayOfWeek,
  GenerationContext,
  ScheduleEntryDTO,
  ScheduleStatus,
  SlotRef,
} from "@/lib/kronos/types";
import {
  api,
  useApi,
  type ScheduleDetailDTO,
} from "@/components/kronos/api";
import {
  ConflictList,
  SlotConflictFeedback,
  describeSlot,
} from "@/components/kronos/conflict-list";
import {
  DAY_ORDER,
  validateMove,
  validateSchedule,
} from "@/components/kronos/scheduler-client";
import { ScheduleGrid } from "@/components/kronos/schedule-grid";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormControl,
  Modal,
  Select,
  Skeleton,
  useToast,
} from "@/components/kronos/ui";
import { cn, formatDateTime } from "@/components/kronos/utils";
import { IconDownload, IconSave } from "@/components/kronos/icons";

type Scope = "group" | "teacher" | "period";
type Mode = "view" | "adjust";
type PdfScope = "full" | "course" | "period" | "teacher";

function deriveFlaggedEntries(
  conflicts: ConflictItem[],
  entries: ScheduleEntryDTO[],
): Set<string> {
  const flagged = new Set<string>();
  for (const conflict of conflicts) {
    if (!conflict.slot) continue;
    if (
      conflict.kind === "TEACHER_DOUBLE_BOOKED" ||
      conflict.kind === "GROUP_DOUBLE_BOOKED"
    ) {
      for (const entry of entries) {
        if (
          entry.dayOfWeek === conflict.slot.dayOfWeek &&
          entry.lessonNumber === conflict.slot.lessonNumber &&
          (entry.teacherId === conflict.entityIds[0] ||
            entry.classGroupId === conflict.entityIds[0])
        ) {
          flagged.add(entry.id);
        }
      }
    }
    if (conflict.kind === "TEACHER_UNAVAILABLE") {
      for (const entry of entries) {
        if (
          entry.teacherId === conflict.entityIds[0] &&
          entry.dayOfWeek === conflict.slot.dayOfWeek &&
          entry.lessonNumber === conflict.slot.lessonNumber
        ) {
          flagged.add(entry.id);
        }
      }
    }
  }
  return flagged;
}

function getPdfTargetOptions(
  pdfScope: PdfScope,
  ctx: GenerationContext,
): Array<{ value: string; label: string }> {
  if (pdfScope === "course") {
    return ctx.courses.map((c) => ({ value: c.id, label: c.name }));
  }
  if (pdfScope === "period") {
    return ctx.periods.map((p) => ({
      value: p.id,
      label: `Período ${p.number}`,
    }));
  }
  if (pdfScope === "teacher") {
    return ctx.teachers.map((t) => ({ value: t.id, label: t.name }));
  }
  return [];
}

function PeriodComposite({
  ctx,
  periodId,
  entries,
  flagged,
}: {
  ctx: GenerationContext;
  periodId: string;
  entries: ScheduleEntryDTO[];
  flagged: ReadonlySet<string>;
}) {
  const period = ctx.periods.find((p) => p.id === periodId);
  const lessonsCount = Math.max(1, period?.lessonsCount ?? 6);
  const periodGroups = ctx.classGroups.filter((g) => g.periodId === periodId);

  if (periodGroups.length === 0) {
    return (
      <div className="rounded-xl bg-carbon shadow-card">
        <EmptyState
          title="Nenhuma turma neste período"
          description="Vincule turmas a este período na tela de Turmas para visualizar as grades consolidadas."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {periodGroups.map((group) => {
        const course = ctx.courses.find((c) => c.id === group.courseId);
        const groupEntries = entries.filter((e) => e.classGroupId === group.id);
        return (
          <section key={group.id} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[14px] font-medium text-paper">{group.name}</h2>
              {course && (
                <span className="rounded-[4px] bg-white/[0.05] px-1.5 py-0.5 font-mono text-caption text-fog">
                  {course.code}
                </span>
              )}
              <span className="num-tabular text-caption text-ash">
                {groupEntries.length} aula(s)
              </span>
            </div>
            <ScheduleGrid
              caption={`Grade semanal da turma ${group.name}`}
              lessonsCount={lessonsCount}
              entries={groupEntries}
              conflictEntryIds={flagged}
            />
          </section>
        );
      })}
    </div>
  );
}

export default function ScheduleDetailPage() {
  const params = useParams<{ id: string }>();
  const scheduleId = params.id;
  const router = useRouter();
  const scheduleQuery = useApi<ScheduleDetailDTO>(
    scheduleId ? `/api/schedules/${scheduleId}` : null,
  );
  const ctxQuery = useApi<GenerationContext>("/api/schedules/preview-context");
  const toast = useToast();

  const schedule = scheduleQuery.data;
  const ctx = ctxQuery.data;

  const [scope, setScope] = useState<Scope>("group");
  const [mode, setMode] = useState<Mode>("view");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [entries, setEntries] = useState<ScheduleEntryDTO[] | null>(null);
  const [moveEntryId, setMoveEntryId] = useState<string | null>(null);
  const [moveDay, setMoveDay] = useState<DayOfWeek>(1);
  const [moveLesson, setMoveLesson] = useState(1);
  const [movingNow, setMovingNow] = useState(false);
  const [feedback, setFeedback] = useState<{
    slotLabel: string;
    conflicts: ConflictItem[];
  } | null>(null);
  const [savingVersion, setSavingVersion] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [pdfScope, setPdfScope] = useState<PdfScope>("full");
  const [pdfTarget, setPdfTarget] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!schedule) return;
    setEntries(schedule.entries.map((entry) => ({ ...entry })));
    setFeedback(null);
  }, [schedule?.id, schedule?.updatedAt, schedule?.version]);

  useEffect(() => {
    if (!ctx) return;
    setSelectedGroupId((prev) => prev || ctx.classGroups[0]?.id || "");
    setSelectedTeacherId((prev) => prev || ctx.teachers[0]?.id || "");
    setSelectedPeriodId((prev) => prev || ctx.periods[0]?.id || "");
  }, [ctx]);

  useEffect(() => {
    setFeedback(null);
  }, [scope, mode, selectedGroupId]);

  const currentEntries = useMemo(() => {
    if (!entries) return [];
    if (scope === "group") {
      return entries.filter((e) => e.classGroupId === selectedGroupId);
    }
    if (scope === "teacher") {
      return entries.filter((e) => e.teacherId === selectedTeacherId);
    }
    return entries.filter((e) => e.periodId === selectedPeriodId);
  }, [entries, scope, selectedGroupId, selectedTeacherId, selectedPeriodId]);

  const lessonsCount = useMemo(() => {
    if (scope === "group") {
      const group = ctx?.classGroups.find((g) => g.id === selectedGroupId);
      const period = group ? ctx?.periods.find((p) => p.id === group.periodId) : undefined;
      if (period) return Math.max(1, period.lessonsCount);
    }
    if (scope === "period") {
      const period = ctx?.periods.find((p) => p.id === selectedPeriodId);
      if (period) return Math.max(1, period.lessonsCount);
    }
    return Math.max(6, ...(ctx?.periods.map((p) => p.lessonsCount) ?? [6]));
  }, [scope, selectedGroupId, selectedPeriodId, ctx]);

  const allConflicts = useMemo(
    () => (ctx && entries ? validateSchedule(ctx, entries) : []),
    [ctx, entries],
  );

  const flagged = useMemo(
    () => (entries ? deriveFlaggedEntries(allConflicts, entries) : new Set<string>()),
    [allConflicts, entries],
  );

  const groupNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const g of ctx?.classGroups ?? []) map[g.id] = g.name;
    return map;
  }, [ctx]);

  const movingEntry = entries?.find((e) => e.id === moveEntryId) ?? null;

  const movePreview = useMemo(() => {
    if (!ctx || !entries || !movingEntry) return null;
    return validateMove(ctx, entries, movingEntry.id, {
      dayOfWeek: moveDay,
      lessonNumber: moveLesson,
    });
  }, [ctx, entries, movingEntry, moveDay, moveLesson]);

  async function requestMove(
    entryId: string,
    target: SlotRef,
  ): Promise<{ ok: boolean; conflicts: unknown[] }> {
    if (!ctx || !entries) return { ok: false, conflicts: [] };

    const localVerdict = validateMove(ctx, entries, entryId, target);
    if (!localVerdict.ok) {
      setFeedback({
        slotLabel: describeSlot(target.dayOfWeek, target.lessonNumber),
        conflicts: localVerdict.conflicts,
      });
      return { ok: false, conflicts: localVerdict.conflicts };
    }

    try {
      const updated = await api.patch<ScheduleEntryDTO>(
        `/api/schedules/${scheduleId}/entries/${entryId}`,
        { dayOfWeek: target.dayOfWeek, lessonNumber: target.lessonNumber },
      );
      setEntries(
        (prev) =>
          prev?.map((e) => (e.id === entryId ? { ...updated } : e)) ?? null,
      );
      setFeedback(null);
      toast.push({
        tone: "success",
        title: "Aula movida",
        description: `Alocada para ${describeSlot(target.dayOfWeek, target.lessonNumber)}.`,
      });
      scheduleQuery.refetch();
      return { ok: true, conflicts: [] };
    } catch (err) {
      if (err instanceof Error && "conflicts" in err) {
        const serverConflicts = (err as { conflicts?: ConflictItem[] }).conflicts ?? [];
        setFeedback({
          slotLabel: describeSlot(target.dayOfWeek, target.lessonNumber),
          conflicts: serverConflicts,
        });
        return { ok: false, conflicts: serverConflicts };
      }
      toast.push({
        tone: "error",
        title: "Falha ao mover a aula",
        description: err instanceof Error ? err.message : undefined,
      });
      return { ok: false, conflicts: [] };
    }
  }

  async function updateStatus(nextStatus: ScheduleStatus) {
    if (!schedule || nextStatus === schedule.status) return;
    setUpdatingStatus(true);
    try {
      await api.patch(`/api/schedules/${schedule.id}`, { status: nextStatus });
      toast.push({ tone: "success", title: "Status atualizado" });
      scheduleQuery.refetch();
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível alterar o status",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function saveAsNewVersion() {
    if (!schedule || !entries) return;
    setSavingVersion(true);
    try {
      const created = await api.post<{ id: string; version: number }>(
        "/api/schedules",
        { sourceScheduleId: schedule.id },
      );
      toast.push({
        tone: "success",
        title: `Versão ${created.version} salva`,
        description: "O horário original permanece intacto.",
      });
      router.push(`/admin/horarios/${created.id}`);
    } catch (err) {
      toast.push({
        tone: "error",
        title: "Não foi possível salvar a nova versão",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingVersion(false);
    }
  }

  async function downloadPdf() {
    if (!schedule) return;
    setExporting(true);
    try {
      const res = await fetch("/api/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          scheduleId: schedule.id,
          scope: pdfScope,
          targetId: pdfTarget || undefined,
        }),
      });
      if (!res.ok) {
        let message = "Não foi possível gerar o PDF agora.";
        try {
          const data = (await res.json()) as { error?: { message?: string } };
          if (data.error?.message) message = data.error.message;
        } catch {
          // mantém mensagem padrão
        }
        toast.push({ tone: "error", title: "Falha na exportação", description: message });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${schedule.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.push({ tone: "success", title: "PDF gerado", description: "O download começou." });
      setExportOpen(false);
    } catch {
      toast.push({
        tone: "error",
        title: "Falha na exportação",
        description: "Não foi possível conectar ao servidor.",
      });
    } finally {
      setExporting(false);
    }
  }

  if (scheduleQuery.error || ctxQuery.error) {
    return (
      <div className="flex flex-col gap-6">
        <ErrorState
          description={scheduleQuery.error ?? ctxQuery.error ?? ""}
          onRetry={() => {
            scheduleQuery.refetch();
            ctxQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (scheduleQuery.loading || ctxQuery.loading || !schedule || !ctx || !entries) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[360px] w-full" />
      </div>
    );
  }

  if (!schedule) {
    return (
      <EmptyState
        title="Horário não encontrado"
        description="Esta versão pode ter sido excluída. Volte para a lista de horários salvos."
        action={
          <Link href="/admin/horarios">
            <Button variant="secondary">Ver horários</Button>
          </Link>
        }
      />
    );
  }

  const dirty =
    JSON.stringify(entries) !== JSON.stringify(schedule.entries);

  const scopeTabs: Array<{ key: Scope; label: string }> = [
    { key: "group", label: "Por turma" },
    { key: "teacher", label: "Por docente" },
    { key: "period", label: "Por período" },
  ];

  const pdfTargetOptions = getPdfTargetOptions(pdfScope, ctx);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/horarios"
          className="text-caption text-fog underline decoration-graphite underline-offset-4 transition-colors hover:text-mist focus-visible:outline-none"
        >
          ← Horários salvos
        </Link>
        <div className="mt-2 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h1 className="text-subheading font-medium text-paper">{schedule.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {schedule.status === "ACTIVE" && <Badge tone="green">Ativo</Badge>}
              {schedule.status === "DRAFT" && <Badge tone="violet">Rascunho</Badge>}
              {schedule.status === "ARCHIVED" && <Badge>Arquivado</Badge>}
              <Badge>v{schedule.version}</Badge>
              <span className="num-tabular text-caption text-fog">
                {entries.length} alocações · atualizado em{" "}
                {formatDateTime(schedule.updatedAt)}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Select
              aria-label="Status do horário"
              value={schedule.status}
              disabled={updatingStatus}
              onChange={(e) => void updateStatus(e.target.value as ScheduleStatus)}
              className="h-9 w-36 py-0 text-[13px]"
            >
              <option value="DRAFT">Rascunho</option>
              <option value="ACTIVE">Ativo</option>
              <option value="ARCHIVED">Arquivado</option>
            </Select>
            <Button
              variant="secondary"
              onClick={() => {
                const options = getPdfTargetOptions(pdfScope, ctx);
                if (pdfScope !== "full" && !options.some((o) => o.value === pdfTarget)) {
                  setPdfTarget(options[0]?.value ?? "");
                }
                setExportOpen(true);
              }}
            >
              <IconDownload />
              Exportar PDF
            </Button>
            <Button
              variant="primary"
              onClick={saveAsNewVersion}
              loading={savingVersion}
            >
              <IconSave />
              Salvar como nova versão
            </Button>
          </div>
        </div>
      </div>

      {dirty && (
        <p
          className="rounded-lg bg-acid-lime/[0.06] px-3.5 py-2.5 text-caption text-mist"
          role="status"
        >
          Ajustes manuais aplicados nesta versão. Crie a versão{" "}
          {schedule.version + 1} quando quiser congelar um novo marco.
        </p>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Escopo de visualização"
          className="flex w-fit gap-1 rounded-lg border border-graphite bg-white/[0.02] p-1"
        >
          {scopeTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={scope === tab.key}
              onClick={() => {
                setScope(tab.key);
                if (tab.key !== "group") setMode("view");
              }}
              className={cn(
                "rounded-md px-3 py-1.5 text-[13px] transition-colors focus-visible:outline-none",
                scope === tab.key
                  ? "bg-obsidian text-paper shadow-card"
                  : "text-fog hover:text-mist",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {scope === "group" && (
            <Select
              aria-label="Selecionar turma"
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="w-full sm:w-60"
            >
              {ctx.classGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          )}
          {scope === "teacher" && (
            <Select
              aria-label="Selecionar docente"
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="w-full sm:w-60"
            >
              {ctx.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
          {scope === "period" && (
            <Select
              aria-label="Selecionar período"
              value={selectedPeriodId}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              className="w-full sm:w-60"
            >
              {ctx.periods.map((p) => (
                <option key={p.id} value={p.id}>
                  Período {p.number}
                </option>
              ))}
            </Select>
          )}

          {scope === "group" && (
            <div
              role="radiogroup"
              aria-label="Modo da grade"
              className="flex gap-1 rounded-lg border border-graphite bg-white/[0.02] p-1"
            >
              {(["view", "adjust"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-caption transition-colors focus-visible:outline-none",
                    mode === m
                      ? "bg-obsidian text-paper shadow-card"
                      : "text-fog hover:text-mist",
                  )}
                >
                  {m === "view" ? "Visualizar" : "Ajustar"}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {mode === "adjust" && (
        <p className="text-caption text-ash">
          Arraste uma aula para outra célula vazia ou clique nela para escolher o
          destino. Todo movimento é validado pelo servidor antes de ser aplicado.
        </p>
      )}

      {scope === "period" ? (
        <PeriodComposite
          ctx={ctx}
          periodId={selectedPeriodId}
          entries={currentEntries}
          flagged={flagged}
        />
      ) : (
        <ScheduleGrid
          caption={
            scope === "group"
              ? `Grade semanal da turma ${groupNames[selectedGroupId] ?? ""}`
              : `Grade semanal do docente ${
                  ctx.teachers.find((t) => t.id === selectedTeacherId)?.name ?? ""
                }`
          }
          lessonsCount={lessonsCount}
          entries={currentEntries}
          adjust={mode === "adjust"}
          conflictEntryIds={flagged}
          secondaryMode={scope === "teacher" ? "group" : "teacher"}
          groupNames={groupNames}
          onMove={(entryId, target) => {
            void requestMove(entryId, target);
            return { ok: true, conflicts: [] };
          }}
          onRequestMoveDialog={(entryId) => {
            const entry = entries.find((e) => e.id === entryId);
            if (!entry) return;
            setMoveEntryId(entryId);
            setMoveDay(entry.dayOfWeek);
            setMoveLesson(entry.lessonNumber);
          }}
        />
      )}

      {mode === "adjust" && feedback && (
        <SlotConflictFeedback slotLabel={feedback.slotLabel}>
          <ConflictList conflicts={feedback.conflicts} ctx={ctx} />
        </SlotConflictFeedback>
      )}

      {allConflicts.length > 0 && (
        <details className="rounded-xl bg-carbon shadow-card">
          <summary className="cursor-pointer select-none px-5 py-3.5 text-[13px] font-medium text-coral-red">
            Validador aponta {allConflicts.length} conflito(s) neste horário
          </summary>
          <div className="px-5 pb-5">
            <ConflictList conflicts={allConflicts} ctx={ctx} />
          </div>
        </details>
      )}

      <Modal
        open={moveEntryId !== null}
        onClose={() => setMoveEntryId(null)}
        title="Mover aula"
        description={
          movingEntry
            ? `${movingEntry.subjectName} — ${movingEntry.teacherName}. Destino validado em tempo real.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setMoveEntryId(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!movePreview?.ok}
              loading={movingNow}
              onClick={async () => {
                if (!movingEntry) return;
                setMovingNow(true);
                await requestMove(movingEntry.id, {
                  dayOfWeek: moveDay,
                  lessonNumber: moveLesson,
                });
                setMovingNow(false);
                setMoveEntryId(null);
              }}
            >
              Mover
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <FormControl label="Dia">
              {(ids) => (
                <Select
                  id={ids.fieldId}
                  value={moveDay}
                  onChange={(e) => setMoveDay(Number(e.target.value) as DayOfWeek)}
                >
                  {DAY_ORDER.map((day) => (
                    <option key={day} value={day}>
                      {describeSlot(day, 1).split(",")[0]}
                    </option>
                  ))}
                </Select>
              )}
            </FormControl>
            <FormControl label="Aula">
              {(ids) => (
                <Select
                  id={ids.fieldId}
                  value={moveLesson}
                  onChange={(e) => setMoveLesson(Number(e.target.value))}
                >
                  {Array.from({ length: lessonsCount }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}ª aula
                    </option>
                  ))}
                </Select>
              )}
            </FormControl>
          </div>
          {movePreview && !movePreview.ok && (
            <SlotConflictFeedback>
              <ConflictList conflicts={movePreview.conflicts} ctx={ctx} />
            </SlotConflictFeedback>
          )}
        </div>
      </Modal>

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Exportar PDF"
        description="Documento A4 paisagem, pronto para impressão."
        footer={
          <>
            <Button variant="ghost" onClick={() => setExportOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={exporting}
              disabled={pdfScope !== "full" && !pdfTarget}
              onClick={downloadPdf}
            >
              Baixar PDF
            </Button>
          </>
        }
      >
        <fieldset className="grid gap-2.5">
          <legend className="sr-only">Escopo do PDF</legend>
          {(
            [
              { key: "full", label: "Horário completo" },
              { key: "course", label: "Por curso" },
              { key: "period", label: "Por período" },
              { key: "teacher", label: "Por docente" },
            ] as Array<{ key: PdfScope; label: string }>
          ).map((option) => (
            <label
              key={option.key}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-md border px-3.5 py-2.5 text-body-sm transition-colors",
                pdfScope === option.key
                  ? "border-mist/40 bg-white/[0.03] text-paper"
                  : "border-graphite text-fog hover:border-smoke hover:text-mist",
              )}
            >
              <input
                type="radio"
                name="pdf-scope"
                value={option.key}
                checked={pdfScope === option.key}
                onChange={() => {
                  const nextOptions = getPdfTargetOptions(option.key, ctx);
                  setPdfScope(option.key);
                  setPdfTarget(nextOptions[0]?.value ?? "");
                }}
                className="accent-acid-lime"
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        {pdfScope !== "full" && (
          <div className="mt-4">
            <FormControl label="Alvo">
              {(ids) => (
                <Select
                  id={ids.fieldId}
                  value={pdfTarget}
                  onChange={(e) => setPdfTarget(e.target.value)}
                >
                  {pdfTargetOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              )}
            </FormControl>
          </div>
        )}
      </Modal>
    </div>
  );
}
