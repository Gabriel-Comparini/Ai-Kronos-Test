"use client";

import { useMemo, useState } from "react";
import { actions, useCourses, useKronosReady, useSubjects, useTeachers } from "@/components/kronos/store";
import { EntityCrud, type CrudField } from "@/components/kronos/entity-crud";
import { Select, useToast } from "@/components/kronos/ui";

export default function DisciplinasPage() {
  const ready = useKronosReady();
  const subjects = useSubjects();
  const courses = useCourses();
  const teachers = useTeachers();
  const toast = useToast();
  const [courseFilter, setCourseFilter] = useState("");

  const filtered = useMemo(
    () =>
      courseFilter
        ? subjects.filter((s) => s.courseId === courseFilter)
        : subjects,
    [subjects, courseFilter],
  );

  const fields: CrudField[] = [
    { key: "name", label: "Nome da disciplina", type: "text", required: true, placeholder: "Programação I" },
    { key: "code", label: "Código", type: "text", required: true, placeholder: "PI", hint: "Sigla exibida nas grades e no PDF." },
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
    {
      key: "weeklyLessons",
      label: "Aulas por semana",
      type: "number",
      required: true,
      min: 1,
      max: 20,
    },
    {
      key: "teacherId",
      label: "Docente responsável",
      type: "select",
      options: [
        { value: "", label: "Sem docente" },
        ...teachers.map((t) => ({ value: t.id, label: t.name })),
      ],
    },
  ];

  return (
    <EntityCrud
      title="Disciplinas"
      description="A carga semanal e o docente responsável orientam a geração automática."
      newLabel="Nova disciplina"
      ready={ready}
      items={filtered}
      searchKeys={["name", "code"]}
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
          header: "Disciplina",
          primary: true,
          render: (subject) => (
            <span className="block">
              <span className="font-medium text-paper">{subject.name}</span>
              <span className="mt-0.5 block font-mono text-caption text-fog">
                {subject.code}
              </span>
            </span>
          ),
        },
        {
          header: "Curso",
          render: (subject) => (
            <span className="text-mist">
              {courses.find((c) => c.id === subject.courseId)?.name ?? "—"}
            </span>
          ),
        },
        {
          header: "Aulas/semana",
          render: (subject) => (
            <span className="num-tabular text-mist">{subject.weeklyLessons}</span>
          ),
        },
        {
          header: "Docente",
          render: (subject) => {
            const teacher = teachers.find((t) => t.id === subject.teacherId);
            return teacher ? (
              <span className="text-mist">{teacher.name}</span>
            ) : (
              <span className="italic text-coral-red/80">Sem docente</span>
            );
          },
        },
      ]}
      fields={fields}
      emptyTitle={
        courseFilter ? "Nenhuma disciplina neste curso" : "Nenhuma disciplina cadastrada"
      }
      emptyDescription={
        courses.length === 0
          ? "Cadastre um curso antes de criar disciplinas."
          : "Cadastre as disciplinas com carga semanal e docente responsável."
      }
      deleteMessage={(subject) =>
        `Excluir "${subject.name}"? Ela deixará de participar das próximas gerações de horário.`
      }
      onCreate={(values) => {
        if (!values.courseId) return;
        actions.addSubject({
          name: values.name ?? "",
          code: values.code ?? "",
          courseId: values.courseId,
          weeklyLessons: Number(values.weeklyLessons ?? 1),
          teacherId: values.teacherId ? values.teacherId : null,
        });
        toast.push({ tone: "success", title: "Disciplina criada" });
      }}
      onUpdate={(id, values) => {
        actions.updateSubject(id, {
          name: values.name ?? "",
          code: values.code ?? "",
          weeklyLessons: Number(values.weeklyLessons ?? 1),
          teacherId: values.teacherId ? values.teacherId : null,
        });
        toast.push({ tone: "success", title: "Disciplina atualizada" });
      }}
      onDelete={(id) => {
        actions.removeSubject(id);
        toast.push({ tone: "info", title: "Disciplina excluída" });
      }}
    />
  );
}
