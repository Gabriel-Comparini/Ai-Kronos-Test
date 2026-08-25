"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type {
  ConflictItem,
  DayOfWeek,
  GenerateResult,
  GenerationContext,
} from "@/lib/kronos/types";
import {
  useAvailability,
  useCourses,
  useClassGroups,
  useKronosReady,
  usePeriods,
  useSubjects,
  useTeachers,
} from "@/components/kronos/store";
import { precheckContext, buildGenerationContext } from "@/components/kronos/generation-context";
import { generateSchedule } from "@/components/kronos/scheduler-client";
import { actions } from "@/components/kronos/store";
import { ConflictList } from "@/components/kronos/conflict-list";
import { ScheduleGrid } from "@/components/kronos/schedule-grid";
import {
  Badge,
  Button,
  FormControl,
  Input,
  Select,
  Skeleton,
  useToast,
} from "@/components/kronos/ui";
import { cn, formatDate } from "@/components/kronos/utils";
import { IconAlert, IconCheck } from "@/components/kronos/icons";

type Phase = "idle" | "validating" | "validated" | "generating" | "generated";

const STEPS = ["Validar dados", "Conferir conflitos", "Gerar horário", "Salvar e exportar"] as const;

export default function GerarPage() {
  const router = useRouter();
  const ready = useKronosReady();
  const courses = useCourses();
  const classGroups = useClassGroups();
  const periods = usePeriods();
  const subjects = useSubjects();
  const teachers = useTeachers();
  const availability = useAvailability();
  const toast = useToast();

  const [phase, setPhase] = useState<Phase>("idle");
  const [preConflicts, setPreConflicts] = useState<ConflictItem[] | null>(null);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [previewGroupId, setPreviewGroupId] = useState("");
  const [scheduleName, setScheduleName] = useState("");

  const ctx = useMemo<GenerationContext>(
    () =>
      buildGenerationContext({
        courses,
        classGroups,
        periods,
        subjects,
        teachers,
        availability,
        schedules: [],
      }),
    [courses, classGroups, periods, subjects, teachers, availability],
  );

  function stepState(index: number): "done" | "active" | "pending" | "error" {
    switch (index) {
      case 0:
        if (phase === "validating") return "active";
        if (phase === "idle") return "pending";
        return "done";
      case 1:
        if (phase === "idle" || phase === "validating") return "pending";
        if (phase === "validated" && (preConflicts?.length ?? 0) > 0) return "error";
        return "done";
      case 2:
        if (phase === "generated") return "done";
        if (phase === "generating") return "active";
        return phase === "validated" && (preConflicts?.length ?? 0) === 0
          ? "pending"
          : "pending";
      case 3:
        return phase === "generated" ? "pending" : "pending";
      default:
        return "pending";
    }
  }

  function runValidation() {
    setPhase("validating");
    window.setTimeout(() => {
      setPreConflicts(precheckContext(ctx));
      setPhase("validated");
    }, 450);
  }

  function runGeneration() {
    setPhase("generating");
    window.setTimeout(() => {
      const generated = generateSchedule(ctx);
      setResult(generated);
      setPreviewGroupId(classGroups[0]?.id ?? "");
      setScheduleName(`Horários ${formatDate(new Date().toISOString())}`);
      setPhase("generated");
    }, 700);
  }

  function saveGenerated() {
    if (!result) return;
    const name = scheduleName.trim() || `Horários ${formatDate(new Date().toISOString())}`;
    const record = actions.addSchedule(name, result.entries);
    toast.push({
      tone: "success",
      title: "Horário salvo",
      description: `Versão 1 criada. Abra para ajustar e exportar o PDF.`,
    });
    router.push(`/admin/horarios/${record.id}`);
  }

  if (!ready) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-[420px] max-w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-[280px] w-full" />
      </div>
    );
  }

  const blocking = preConflicts ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-subheading font-medium text-paper">Gerar horários</h1>
        <p className="mt-1.5 max-w-xl text-body-sm text-fog">
          O gerador respeita disponibilidade docente, cargas semanais e limites
          de cada período. Nada é salvo antes da sua revisão.
        </p>
      </div>

      <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-0" aria-label="Etapas do fluxo de geração">
        {STEPS.map((step, index) => {
          const state = stepState(index);
          return (
            <li key={step} className="flex items-center gap-3 sm:flex-1">
              <span
                className={cn(
                  "num-tabular flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-caption",
                  state === "done" && "border-pulse-green/40 bg-pulse-green/10 text-pulse-green",
                  state === "active" && "border-mist/50 bg-white/[0.05] text-paper",
                  state === "error" && "border-coral-red/40 bg-coral-red/10 text-coral-red",
                  state === "pending" && "border-graphite text-fog",
                )}
                aria-hidden
              >
                {state === "done" ? <IconCheck width={13} height={13} /> : state === "error" ? <IconAlert width={13} height={13} /> : index + 1}
              </span>
              <span
                className={cn(
                  "text-[13px]",
                  state === "pending" ? "text-fog" : "text-paper",
                )}
              >
                {step}
              </span>
              {index < STEPS.length - 1 && (
                <span className="hidden h-px flex-1 bg-graphite sm:block" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>

      {(phase === "idle" || phase === "validating") && (
        <section className="rounded-xl bg-carbon p-6 shadow-card">
          <h2 className="text-[15px] font-medium text-paper">Pré-checagem do modelo acadêmico</h2>
          <p className="mt-1.5 max-w-lg text-body-sm text-fog">
            Verifica disciplinas sem docente, cargas impossíveis e docentes com
            disponibilidade insuficiente antes de distribuir as aulas.
          </p>
          <ul className="num-tabular mt-5 grid gap-2 text-body-sm text-mist sm:grid-cols-2">
            <li className="rounded-md bg-white/[0.02] px-3.5 py-2.5">{courses.length} cursos</li>
            <li className="rounded-md bg-white/[0.02] px-3.5 py-2.5">{classGroups.length} turmas</li>
            <li className="rounded-md bg-white/[0.02] px-3.5 py-2.5">{subjects.length} disciplinas</li>
            <li className="rounded-md bg-white/[0.02] px-3.5 py-2.5">{teachers.length} docentes</li>
          </ul>
          <Button
            variant="primary"
            size="lg"
            loading={phase === "validating"}
            onClick={runValidation}
            className="mt-6"
          >
            Validar dados
          </Button>
        </section>
      )}

      {phase === "validated" && (
        <section
          aria-live="polite"
          className={
            blocking.length > 0
              ? "rounded-xl border border-coral-red/25 bg-coral-red/[0.04] p-6"
              : "rounded-xl border border-pulse-green/25 bg-pulse-green/[0.04] p-6"
          }
        >
          {blocking.length === 0 ? (
            <>
              <h2 className="flex items-center gap-2 text-[15px] font-medium text-paper">
                <IconCheck className="text-pulse-green" />
                Modelo válido — pronto para gerar
              </h2>
              <p className="mt-1.5 text-body-sm text-fog">
                Nenhum impedimento encontrado nas configurações atuais.
              </p>
              <Button variant="primary" size="lg" className="mt-6" onClick={runGeneration}>
                Gerar horário
              </Button>
            </>
          ) : (
            <>
              <h2 className="flex items-center gap-2 text-[15px] font-medium text-paper">
                <IconAlert className="text-coral-red" />
                {blocking.length} impedimento(s) impedem a geração
              </h2>
              <p className="mt-1.5 text-body-sm text-mist">
                Corrija os itens abaixo no cadastro antes de tentar novamente.
              </p>
              <div className="mt-4">
                <ConflictList conflicts={blocking} ctx={ctx} />
              </div>
              <div className="mt-6 flex gap-2">
                <Button variant="secondary" onClick={() => setPhase("idle")}>
                  Rodar pré-checagem novamente
                </Button>
                <Button variant="ghost" onClick={() => router.push("/admin/disciplinas")}>
                  Abrir disciplinas
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {phase === "generating" && (
        <section className="rounded-xl bg-carbon p-10 text-center shadow-card">
          <p className="mx-auto w-fit animate-pulse text-body-sm text-fog">
            Distribuindo aulas pela semana…
          </p>
        </section>
      )}

      {phase === "generated" && result && (
        <section aria-live="polite" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-carbon p-5 shadow-card">
            <Badge tone={result.ok ? "green" : "red"}>
              {result.ok ? "Geração concluída" : "Parcial"}
            </Badge>
            <span className="num-tabular text-body-sm text-mist">
              {result.stats.placed}/{result.stats.required} aulas alocadas ·{" "}
              {result.stats.teachersUsed} docentes utilizados
            </span>
            {result.conflicts.length > 0 && (
              <span className="num-tabular text-caption text-coral-red">
                {result.conflicts.length} conflito(s) listados abaixo
              </span>
            )}
          </div>

          {result.conflicts.length > 0 && (
            <ConflictList conflicts={result.conflicts} ctx={ctx} />
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[15px] font-medium text-paper">Prévia por turma</h2>
            <Select
              aria-label="Turma da prévia"
              value={previewGroupId}
              onChange={(e) => setPreviewGroupId(e.target.value)}
              className="w-full sm:w-64"
            >
              {classGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </div>

          <ScheduleGrid
            caption={`Prévia da grade gerada para ${classGroups.find((g) => g.id === previewGroupId)?.name ?? ""}`}
            lessonsCount={Math.max(6, ...periods.map((p) => p.lessonsCount))}
            entries={result.entries.filter((e) => e.classGroupId === previewGroupId)}
          />

          <div className="rounded-xl bg-carbon p-6 shadow-card">
            <h2 className="text-[15px] font-medium text-paper">Salvar horário</h2>
            <p className="mt-1.5 text-body-sm text-fog">
              Depois de salvar você poderá ajustar na grade e exportar PDFs por
              turma, período, docente ou completo.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:max-w-md">
              <FormControl label="Nome do horário" required>
                {(ids) => (
                  <Input
                    id={ids.fieldId}
                    value={scheduleName}
                    onChange={(e) => setScheduleName(e.target.value)}
                    placeholder={`Horários ${formatDate(new Date().toISOString())}`}
                  />
                )}
              </FormControl>
              <Button variant="primary" size="lg" onClick={saveGenerated}>
                Salvar e abrir grade
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
