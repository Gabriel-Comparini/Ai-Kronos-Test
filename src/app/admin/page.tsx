"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  useApi,
  type ClassGroupDTO,
  type CourseDTO,
  type PeriodDTO,
  type ScheduleSummaryDTO,
  type SubjectDTO,
  type TeacherDTO,
} from "@/components/kronos/api";
import {
  IconChevronRight,
  IconCheck,
  IconClock,
  IconWand,
} from "@/components/kronos/icons";
import { Badge, Button, PageHeader, Skeleton } from "@/components/kronos/ui";
import { cn, formatDateTime } from "@/components/kronos/utils";

export default function DashboardPage() {
  const coursesQuery = useApi<CourseDTO[]>("/api/courses");
  const groupsQuery = useApi<ClassGroupDTO[]>("/api/class-groups");
  const subjectsQuery = useApi<SubjectDTO[]>("/api/subjects");
  const teachersQuery = useApi<TeacherDTO[]>("/api/teachers");
  const periodsQuery = useApi<PeriodDTO[]>("/api/periods");
  const schedulesQuery = useApi<ScheduleSummaryDTO[]>("/api/schedules");

  const loading =
    coursesQuery.loading ||
    groupsQuery.loading ||
    subjectsQuery.loading ||
    teachersQuery.loading ||
    periodsQuery.loading ||
    schedulesQuery.loading;

  const error =
    coursesQuery.error ??
    groupsQuery.error ??
    subjectsQuery.error ??
    teachersQuery.error ??
    periodsQuery.error ??
    schedulesQuery.error;

  function refetchAll() {
    coursesQuery.refetch();
    groupsQuery.refetch();
    subjectsQuery.refetch();
    teachersQuery.refetch();
    periodsQuery.refetch();
    schedulesQuery.refetch();
  }

  const courses = coursesQuery.data ?? [];
  const classGroups = groupsQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const teachers = teachersQuery.data ?? [];
  const periods = periodsQuery.data ?? [];
  const schedules = schedulesQuery.data ?? [];

  const stats = useMemo(() => {
    const subjectsWithoutTeacher = subjects.filter((s) => !s.teacherId).length;
    const teachersWithAvailability = teachers.filter(
      (t) => t.availabilityCount > 0,
    ).length;
    const totalLessons = subjects.reduce((acc, s) => acc + s.weeklyLessons, 0);
    return { subjectsWithoutTeacher, teachersWithAvailability, totalLessons };
  }, [subjects, teachers]);

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-64" />
        <PageHeader title="Visão geral" />
        <div className="rounded-xl bg-coral-red/[0.07] p-6 shadow-card text-body-sm text-mist">
          {error}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Skeleton className="h-[380px] w-full" />
          <div className="flex flex-col gap-6">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      </div>
    );
  }

  const modelComplete =
    courses.length > 0 &&
    classGroups.length > 0 &&
    subjects.length > 0 &&
    teachers.length > 0;
  const availabilityComplete =
    teachers.length > 0 &&
    stats.teachersWithAvailability === teachers.length &&
    stats.subjectsWithoutTeacher === 0;

  const steps = [
    {
      title: "Modelo acadêmico",
      meta: `${courses.length} cursos · ${classGroups.length} turmas · ${subjects.length} disciplinas · ${teachers.length} docentes`,
      hint:
        stats.subjectsWithoutTeacher > 0
          ? `${stats.subjectsWithoutTeacher} disciplina(s) sem docente`
          : "Cursos, turmas, disciplinas e docentes cadastrados",
      done: modelComplete,
      href: "/admin/cursos",
    },
    {
      title: "Disponibilidade dos docentes",
      meta: `${stats.teachersWithAvailability} de ${teachers.length} com grade registrada`,
      hint: "Marque dia a dia quando cada docente pode lecionar",
      done: availabilityComplete,
      href: "/admin/docentes",
    },
    {
      title: "Gerar horário",
      meta: `${periods.length} períodos · ${periods[0]?.lessonsCount ?? 6} aulas por dia · ${stats.totalLessons} aulas/semana por curso`,
      hint: "Validação automática antes de gerar",
      done: schedules.length > 0,
      href: "/admin/gerar",
    },
    {
      title: "Revisar e ajustar",
      meta:
        schedules.length > 0
          ? `Último: ${schedules[0]?.name}`
          : "Nenhum horário salvo ainda",
      hint: "Arraste aulas na grade com validação do servidor",
      done: schedules.length > 0,
      href:
        schedules.length > 0
          ? `/admin/horarios/${schedules[0]?.id ?? ""}`
          : "/admin/horarios",
    },
    {
      title: "Exportar PDF",
      meta: "Escopos completo, curso, período e docente",
      hint: "Documento pronto para impressão A4 paisagem",
      done: false,
      href: schedules.length > 0 ? `/admin/horarios/${schedules[0]?.id ?? ""}` : "/admin/horarios",
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Visão geral"
        description="Acompanhe o fluxo do horário escolar do cadastro até a exportação."
        actions={
          <Link href="/admin/gerar" tabIndex={-1}>
            <Button variant="primary">
              <IconWand />
              Gerar horários
            </Button>
          </Link>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <section aria-label="Fluxo recomendado" className="min-w-0">
          <ol className="overflow-hidden rounded-xl bg-carbon shadow-card">
            {steps.map((step, index) => (
              <li key={step.title}>
                <Link
                  href={step.href}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02] focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      "num-tabular flex size-7 shrink-0 items-center justify-center rounded-full border text-caption font-mono",
                      step.done
                        ? "border-pulse-green/40 bg-pulse-green/10 text-pulse-green"
                        : "border-graphite text-fog",
                    )}
                    aria-hidden
                  >
                    {step.done ? <IconCheck width={13} height={13} /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium text-paper">
                      {step.title}
                    </span>
                    <span className="mt-0.5 block truncate text-caption text-fog">
                      {step.meta}
                      <span className="text-ash"> — {step.hint}</span>
                    </span>
                  </span>
                  <IconChevronRight
                    width={14}
                    height={14}
                    className="shrink-0 text-ash transition-transform group-hover:translate-x-0.5 group-hover:text-fog"
                  />
                </Link>
                {index < steps.length - 1 && (
                  <div className="mx-5 border-b border-graphite/60" aria-hidden />
                )}
              </li>
            ))}
          </ol>
        </section>

        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-label="Horários salvos"
            className="rounded-xl bg-carbon p-5 shadow-card"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-medium text-paper">Horários salvos</h2>
              <IconClock width={15} height={15} className="text-ash" />
            </div>
            {schedules.length === 0 ? (
              <p className="py-2 text-body-sm text-fog">
                Nenhum horário salvo ainda. Gere o primeiro para começar.
              </p>
            ) : (
              <ul className="flex flex-col">
                {schedules.slice(0, 3).map((schedule) => (
                  <li key={schedule.id}>
                    <Link
                      href={`/admin/horarios/${schedule.id}`}
                      className="block rounded-md px-2 py-2 transition-colors hover:bg-white/[0.03] focus-visible:outline-none"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] text-mist">
                          {schedule.name}
                        </span>
                        <Badge
                          tone={
                            schedule.status === "ACTIVE"
                              ? "green"
                              : schedule.status === "DRAFT"
                                ? "violet"
                                : "neutral"
                          }
                        >
                          {schedule.status === "DRAFT"
                            ? "Rascunho"
                            : schedule.status === "ACTIVE"
                              ? "Ativo"
                              : "Arquivado"}
                        </Badge>
                      </span>
                      <span className="num-tabular mt-0.5 block text-caption text-ash">
                        v{schedule.version} · {formatDateTime(schedule.updatedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/admin/horarios"
              className="mt-3 inline-block text-caption text-fog underline decoration-graphite underline-offset-4 transition-colors hover:text-mist focus-visible:outline-none"
            >
              Ver todos os horários
            </Link>
          </section>

          <section
            aria-label="Atalhos rápidos"
            className="rounded-xl bg-carbon p-5 shadow-card"
          >
            <h2 className="mb-3 text-[14px] font-medium text-paper">Atalhos</h2>
            <ul className="flex flex-col gap-1 text-body-sm">
              {[
                { href: "/admin/disciplinas", label: "Disciplinas sem docente" },
                { href: "/admin/docentes", label: "Grade de disponibilidade" },
                { href: "/admin/turmas", label: "Turmas por curso" },
                { href: "/admin/periodos", label: "Aulas por período" },
              ].map((shortcut) => (
                <li key={shortcut.href}>
                  <Link
                    href={shortcut.href}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 text-fog transition-colors hover:bg-white/[0.03] hover:text-paper focus-visible:outline-none"
                  >
                    {shortcut.label}
                    <IconChevronRight width={13} height={13} className="text-ash" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
