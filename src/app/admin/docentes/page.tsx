"use client";

import Link from "next/link";
import { actions, useAvailability, useKronosReady, usePeriods, useSubjects, useTeachers } from "@/components/kronos/store";
import { EntityCrud } from "@/components/kronos/entity-crud";
import { IconCalendar } from "@/components/kronos/icons";
import { useToast } from "@/components/kronos/ui";
import { DAY_ORDER } from "@/components/kronos/scheduler-client";

export default function DocentesPage() {
  const ready = useKronosReady();
  const teachers = useTeachers();
  const subjects = useSubjects();
  const periods = usePeriods();
  const availability = useAvailability();
  const toast = useToast();

  const lessonsCount = periods[0]?.lessonsCount ?? 6;

  function availabilitySummary(teacherId: string): string {
    const slots = availability[teacherId];
    if (!slots) return "Sem grade";
    let available = 0;
    for (const day of DAY_ORDER) {
      for (let lesson = 1; lesson <= lessonsCount; lesson += 1) {
        if (slots[`${day}-${lesson}`] === "AVAILABLE") available += 1;
      }
    }
    return `${available} de ${DAY_ORDER.length * lessonsCount} horários livres`;
  }

  return (
    <EntityCrud
      title="Docentes"
      description="Cada docente tem uma grade de disponibilidade usada como restrição rígida na geração."
      newLabel="Novo docente"
      ready={ready}
      items={teachers}
      searchKeys={["name"]}
      columns={[
        {
          header: "Docente",
          primary: true,
          render: (teacher) => (
            <span className="block">
              <span className="font-medium text-paper">{teacher.name}</span>
              {teacher.email && (
                <span className="mt-0.5 block truncate text-caption text-fog">
                  {teacher.email}
                </span>
              )}
            </span>
          ),
        },
        {
          header: "Disciplinas",
          render: (teacher) => {
            const taught = subjects.filter((s) => s.teacherId === teacher.id);
            return taught.length > 0 ? (
              <span className="text-mist">
                {taught
                  .map((s) => s.code)
                  .slice(0, 3)
                  .join(", ")}
                {taught.length > 3 && ` +${taught.length - 3}`}
              </span>
            ) : (
              <span className="italic text-ash">—</span>
            );
          },
        },
        {
          header: "Disponibilidade",
          render: (teacher) => (
            <span className="num-tabular text-mist">
              {availabilitySummary(teacher.id)}
            </span>
          ),
        },
      ]}
      fields={[
        { key: "name", label: "Nome completo", type: "text", required: true, placeholder: "Ana Ribeiro" },
        { key: "email", label: "E-mail institucional", type: "email", placeholder: "nome@etecbq.sp.gov.br" },
      ]}
      emptyTitle="Nenhum docente cadastrado"
      emptyDescription="Cadastre os docentes e registre a disponibilidade de cada um na grade semanal."
      deleteMessage={(teacher) =>
        `Excluir "${teacher.name}"? As disciplinas sob a responsabilidade dele ficarão sem docente.`
      }
      extraRowActions={(teacher) => (
        <Link
          href={`/admin/docentes/${teacher.id}/disponibilidade`}
          aria-label={`Disponibilidade de ${teacher.name}`}
          title="Disponibilidade"
          className="inline-flex size-7 items-center justify-center rounded-md text-fog transition-colors hover:bg-white/[0.06] hover:text-paper focus-visible:outline-none"
        >
          <IconCalendar />
        </Link>
      )}
      onCreate={(values) => {
        actions.addTeacher({
          name: values.name ?? "",
          email: values.email ? values.email : null,
        });
        toast.push({ tone: "success", title: "Docente criado", description: "Registre a disponibilidade dele na grade semanal." });
      }}
      onUpdate={(id, values) => {
        actions.updateTeacher(id, {
          name: values.name ?? "",
          email: values.email ? values.email : null,
        });
        toast.push({ tone: "success", title: "Docente atualizado" });
      }}
      onDelete={(id) => {
        actions.removeTeacher(id);
        toast.push({ tone: "info", title: "Docente excluído", description: "As disciplinas dele ficaram sem responsável." });
      }}
    />
  );
}
