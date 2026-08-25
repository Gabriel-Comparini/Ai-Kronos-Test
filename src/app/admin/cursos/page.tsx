"use client";

import { actions, useCourses, useClassGroups, useKronosReady, useSubjects } from "@/components/kronos/store";
import { EntityCrud } from "@/components/kronos/entity-crud";
import { useToast } from "@/components/kronos/ui";

export default function CursosPage() {
  const ready = useKronosReady();
  const courses = useCourses();
  const classGroups = useClassGroups();
  const subjects = useSubjects();
  const toast = useToast();

  return (
    <EntityCrud
      title="Cursos"
      description="Cada curso agrupa turmas e disciplinas que compõem a grade."
      newLabel="Novo curso"
      ready={ready}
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
            <span className="num-tabular text-mist">
              {classGroups.filter((g) => g.courseId === course.id).length}
            </span>
          ),
        },
        {
          header: "Disciplinas",
          render: (course) => (
            <span className="num-tabular text-mist">
              {subjects.filter((s) => s.courseId === course.id).length}
            </span>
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
      onCreate={(values) => {
        actions.addCourse({ name: values.name ?? "", code: values.code ?? "" });
        toast.push({ tone: "success", title: "Curso criado" });
      }}
      onUpdate={(id, values) => {
        actions.updateCourse(id, { name: values.name ?? "", code: values.code ?? "" });
        toast.push({ tone: "success", title: "Curso atualizado" });
      }}
      onDelete={(id) => {
        actions.removeCourse(id);
        toast.push({ tone: "info", title: "Curso excluído", description: "Turmas e disciplinas vinculadas também foram removidas." });
      }}
    />
  );
}
