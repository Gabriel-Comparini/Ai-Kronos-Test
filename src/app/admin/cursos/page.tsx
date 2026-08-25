"use client";

import { api, useApi, type CourseDTO } from "@/components/kronos/api";
import { EntityCrud } from "@/components/kronos/entity-crud";
import { useToast } from "@/components/kronos/ui";

export default function CursosPage() {
  const { data, loading, error, refetch } = useApi<CourseDTO[]>("/api/courses");
  const toast = useToast();
  const courses = data ?? [];

  return (
    <EntityCrud
      title="Cursos"
      description="Cada curso agrupa turmas e disciplinas que compõem a grade."
      newLabel="Novo curso"
      ready={!loading}
      error={error}
      onRetry={refetch}
      items={courses}
      searchKeys={["name", "code"]}
      columns={[
        {
          header: "Curso",
          primary: true,
          render: (course) => (
            <span className="font-medium text-paper">{course.name}</span>
          ),
        },
        {
          header: "Código",
          render: (course) => (
            <span className="rounded-[4px] bg-white/[0.05] px-1.5 py-0.5 font-mono text-caption text-mist">
              {course.code}
            </span>
          ),
        },
        {
          header: "Turmas",
          render: (course) => (
            <span className="num-tabular text-mist">{course.classGroupsCount}</span>
          ),
        },
        {
          header: "Disciplinas",
          render: (course) => (
            <span className="num-tabular text-mist">{course.subjectsCount}</span>
          ),
        },
      ]}
      fields={[
        { key: "name", label: "Nome do curso", type: "text", required: true, placeholder: "Informática" },
        { key: "code", label: "Código", type: "text", required: true, placeholder: "INF", hint: "Sigla curta usada nas grades e no PDF." },
      ]}
      emptyTitle="Nenhum curso cadastrado"
      emptyDescription="Crie o primeiro curso para começar a montar o modelo acadêmico da escola."
      deleteMessage={(course) =>
        `Excluir "${course.name}" remove também as turmas e disciplinas vinculadas a ele. Esta ação não pode ser desfeita.`
      }
      onCreate={async (values) => {
        try {
          await api.post("/api/courses", { name: values.name, code: values.code });
          toast.push({ tone: "success", title: "Curso criado" });
          refetch();
        } catch (err) {
          toast.push({
            tone: "error",
            title: "Não foi possível criar o curso",
            description: err instanceof Error ? err.message : undefined,
          });
          throw err;
        }
      }}
      onUpdate={async (id, values) => {
        try {
          await api.patch(`/api/courses/${id}`, { name: values.name, code: values.code });
          toast.push({ tone: "success", title: "Curso atualizado" });
          refetch();
        } catch (err) {
          toast.push({
            tone: "error",
            title: "Não foi possível atualizar",
            description: err instanceof Error ? err.message : undefined,
          });
          throw err;
        }
      }}
      onDelete={async (id) => {
        try {
          await api.del(`/api/courses/${id}`);
          toast.push({ tone: "info", title: "Curso excluído", description: "Turmas e disciplinas vinculadas também foram removidas." });
          refetch();
        } catch (err) {
          toast.push({
            tone: "error",
            title: "Não foi possível excluir",
            description: err instanceof Error ? err.message : undefined,
          });
          throw err;
        }
      }}
    />
  );
}
