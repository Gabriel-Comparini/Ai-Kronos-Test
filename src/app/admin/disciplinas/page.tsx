"use client";

import { useMemo, useState } from "react";
import {
  api,
  useApi,
  type CourseDTO,
  type SubjectDTO,
  type TeacherDTO,
} from "@/components/kronos/api";
import { EntityCrud, type CrudField } from "@/components/kronos/entity-crud";
import { Select, useToast } from "@/components/kronos/ui";

export default function DisciplinasPage() {
  const subjectsQuery = useApi<SubjectDTO[]>("/api/subjects");
  const coursesQuery = useApi<CourseDTO[]>("/api/courses");
  const teachersQuery = useApi<TeacherDTO[]>("/api/teachers");
  const toast = useToast();
  const [courseFilter, setCourseFilter] = useState("");

  const subjects = subjectsQuery.data ?? [];
  const courses = coursesQuery.data ?? [];
  const teachers = teachersQuery.data ?? [];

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

  function describeError(err: unknown, action: string) {
    toast.push({
      tone: "error",
      title: action,
      description: err instanceof Error ? err.message : undefined,
    });
  }

  return (
    <EntityCrud
      title="Disciplinas"
      description="A carga semanal e o docente responsável orientam a geração automática."
      newLabel="Nova disciplina"
      ready={!subjectsQuery.loading && !coursesQuery.loading && !teachersQuery.loading}
      error={subjectsQuery.error ?? coursesQuery.error ?? teachersQuery.error}
      onRetry={() => {
        subjectsQuery.refetch();
        coursesQuery.refetch();
        teachersQuery.refetch();
      }}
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
          render: (subject) =>
            subject.teacherName ? (
              <span className="text-mist">{subject.teacherName}</span>
            ) : (
              <span className="italic text-coral-red/80">Sem docente</span>
            ),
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
      onCreate={async (values) => {
        try {
          await api.post("/api/subjects", {
            name: values.name,
            code: values.code,
            courseId: values.courseId,
            weeklyLessons: Number(values.weeklyLessons),
            teacherId: values.teacherId ? values.teacherId : null,
          });
          toast.push({ tone: "success", title: "Disciplina criada" });
          subjectsQuery.refetch();
        } catch (err) {
          describeError(err, "Não foi possível criar a disciplina");
          throw err;
        }
      }}
      onUpdate={async (id, values) => {
        try {
          await api.patch(`/api/subjects/${id}`, {
            name: values.name,
            code: values.code,
            weeklyLessons: Number(values.weeklyLessons),
            teacherId: values.teacherId ? values.teacherId : null,
          });
          toast.push({ tone: "success", title: "Disciplina atualizada" });
          subjectsQuery.refetch();
        } catch (err) {
          describeError(err, "Não foi possível atualizar");
          throw err;
        }
      }}
      onDelete={async (id) => {
        try {
          await api.del(`/api/subjects/${id}`);
          toast.push({ tone: "info", title: "Disciplina excluída" });
          subjectsQuery.refetch();
        } catch (err) {
          describeError(err, "Não foi possível excluir");
          throw err;
        }
      }}
    />
  );
}
