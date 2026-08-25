"use client";

import Link from "next/link";
import { api, useApi, type TeacherDTO } from "@/components/kronos/api";
import { EntityCrud } from "@/components/kronos/entity-crud";
import { IconCalendar } from "@/components/kronos/icons";
import { useToast } from "@/components/kronos/ui";

export default function DocentesPage() {
  const { data, loading, error, refetch } = useApi<TeacherDTO[]>("/api/teachers");
  const toast = useToast();
  const teachers = data ?? [];

  function describeError(err: unknown, action: string) {
    toast.push({
      tone: "error",
      title: action,
      description: err instanceof Error ? err.message : undefined,
    });
  }

  return (
    <EntityCrud
      title="Docentes"
      description="Cada docente tem uma grade de disponibilidade usada como restrição rígida na geração."
      newLabel="Novo docente"
      ready={!loading}
      error={error}
      onRetry={refetch}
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
          render: (teacher) =>
            teacher.subjectsCount > 0 ? (
              <span className="num-tabular text-mist">{teacher.subjectsCount}</span>
            ) : (
              <span className="italic text-ash">—</span>
            ),
        },
        {
          header: "Disponibilidade",
          render: (teacher) =>
            teacher.availabilityCount > 0 ? (
              <Link
                href={`/admin/docentes/${teacher.id}/disponibilidade`}
                className="num-tabular text-mist underline decoration-graphite underline-offset-4 transition-colors hover:text-paper focus-visible:outline-none"
              >
                {teacher.availabilityCount} horários registrados
              </Link>
            ) : (
              <span className="italic text-coral-red/80">Grade vazia</span>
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
      onCreate={async (values) => {
        try {
          await api.post("/api/teachers", {
            name: values.name,
            email: values.email ? values.email : null,
          });
          toast.push({ tone: "success", title: "Docente criado", description: "Registre a disponibilidade dele na grade semanal." });
          refetch();
        } catch (err) {
          describeError(err, "Não foi possível criar o docente");
          throw err;
        }
      }}
      onUpdate={async (id, values) => {
        try {
          await api.patch(`/api/teachers/${id}`, {
            name: values.name,
            email: values.email ? values.email : null,
          });
          toast.push({ tone: "success", title: "Docente atualizado" });
          refetch();
        } catch (err) {
          describeError(err, "Não foi possível atualizar");
          throw err;
        }
      }}
      onDelete={async (id) => {
        try {
          await api.del(`/api/teachers/${id}`);
          toast.push({ tone: "info", title: "Docente excluído", description: "As disciplinas dele ficaram sem responsável." });
          refetch();
        } catch (err) {
          describeError(err, "Não foi possível excluir");
          throw err;
        }
      }}
    />
  );
}
