"use client";

import { useMemo, useState } from "react";
import {
  api,
  useApi,
  type ClassGroupDTO,
  type CourseDTO,
} from "@/components/kronos/api";
import { EntityCrud, type CrudField } from "@/components/kronos/entity-crud";
import { Select, useToast } from "@/components/kronos/ui";

export default function TurmasPage() {
  const groupsQuery = useApi<ClassGroupDTO[]>("/api/class-groups");
  const coursesQuery = useApi<CourseDTO[]>("/api/courses");
  const toast = useToast();
  const [courseFilter, setCourseFilter] = useState("");

  const groups = groupsQuery.data ?? [];
  const courses = coursesQuery.data ?? [];

  const filtered = useMemo(
    () =>
      courseFilter ? groups.filter((g) => g.courseId === courseFilter) : groups,
    [groups, courseFilter],
  );

  const fields: CrudField[] = [
    { key: "name", label: "Nome da turma", type: "text", required: true, placeholder: "Informática 1º A" },
    {
      key: "courseId",
      label: "Curso",
      type: "select",
      required: true,
      options: [
        ...(courses.length > 0
          ? courses.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))
          : [{ value: "", label: "Cadastre um curso primeiro" }]),
      ],
    },
  ];

  function describeError(err: unknown, action: string) {
    toast.push({
      tone: "error",
      title: action,
      description: err instanceof Error ? err.message : undefined,
    });
  }

  return (
    <EntityCrud
      title="Turmas"
      description="As turmas recebem as alocações de aula na grade semanal."
      newLabel="Nova turma"
      ready={!groupsQuery.loading && !coursesQuery.loading}
      error={groupsQuery.error ?? coursesQuery.error}
      onRetry={() => {
        groupsQuery.refetch();
        coursesQuery.refetch();
      }}
      items={filtered}
      searchKeys={["name"]}
      toolbar={
        <Select
          aria-label="Filtrar por curso"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="h-9 w-full py-0 text-[13px] sm:w-56"
        >
          <option value="">Todos os cursos</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      }
      columns={[
        {
          header: "Turma",
          primary: true,
          render: (group) => (
            <span className="block">
              <span className="font-medium text-paper">{group.name}</span>
              <span className="num-tabular mt-0.5 block text-caption text-fog">
                {group.entriesCount} alocação(ões) em grades salvas
              </span>
            </span>
          ),
        },
        {
          header: "Curso",
          render: (group) => (
            <span className="text-mist">{group.course?.name ?? "—"}</span>
          ),
        },
      ]}
      fields={fields}
      emptyTitle={
        courseFilter ? "Nenhuma turma neste curso" : "Nenhuma turma cadastrada"
      }
      emptyDescription={
        courses.length === 0
          ? "Cadastre um curso antes de criar turmas."
          : "Crie turmas para distribuir as aulas na grade semanal."
      }
      deleteMessage={(group) =>
        `Excluir a turma "${group.name}"? As alocações dela em horários salvos serão removidas em cascata pelo banco.`
      }
      onCreate={async (values) => {
        try {
          await api.post("/api/class-groups", { name: values.name, courseId: values.courseId });
          toast.push({ tone: "success", title: "Turma criada" });
          groupsQuery.refetch();
        } catch (err) {
          describeError(err, "Não foi possível criar a turma");
          throw err;
        }
      }}
      onUpdate={async (id, values) => {
        try {
          await api.patch(`/api/class-groups/${id}`, { name: values.name, courseId: values.courseId });
          toast.push({ tone: "success", title: "Turma atualizada" });
          groupsQuery.refetch();
        } catch (err) {
          describeError(err, "Não foi possível atualizar");
          throw err;
        }
      }}
      onDelete={async (id) => {
        try {
          await api.del(`/api/class-groups/${id}`);
          toast.push({ tone: "info", title: "Turma excluída" });
          groupsQuery.refetch();
        } catch (err) {
          describeError(err, "Não foi possível excluir");
          throw err;
        }
      }}
    />
  );
}
