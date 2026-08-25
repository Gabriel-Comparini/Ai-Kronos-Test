"use client";

import { useMemo, useState } from "react";
import { actions, useCourses, useClassGroups, useKronosReady } from "@/components/kronos/store";
import { EntityCrud, type CrudField } from "@/components/kronos/entity-crud";
import { Select } from "@/components/kronos/ui";
import { useToast } from "@/components/kronos/ui";

export default function TurmasPage() {
  const ready = useKronosReady();
  const courses = useCourses();
  const classGroups = useClassGroups();
  const toast = useToast();
  const [courseFilter, setCourseFilter] = useState("");

  const filtered = useMemo(
    () =>
      courseFilter
        ? classGroups.filter((g) => g.courseId === courseFilter)
        : classGroups,
    [classGroups, courseFilter],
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

  return (
    <EntityCrud
      title="Turmas"
      description="As turmas recebem as alocações de aula na grade semanal."
      newLabel="Nova turma"
      ready={ready}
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
            <span className="font-medium text-paper">{group.name}</span>
          ),
        },
        {
          header: "Curso",
          render: (group) => (
            <span className="text-mist">
              {courses.find((c) => c.id === group.courseId)?.name ?? "—"}
            </span>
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
        `Excluir a turma "${group.name}"? As alocações existentes dela nas grades salvas permanecerão até serem regeradas.`
      }
      onCreate={(values) => {
        if (!values.courseId) return;
        actions.addClassGroup({ name: values.name ?? "", courseId: values.courseId });
        toast.push({ tone: "success", title: "Turma criada" });
      }}
      onUpdate={(id, values) => {
        actions.updateClassGroup(id, { name: values.name ?? "", courseId: values.courseId ?? "" });
        toast.push({ tone: "success", title: "Turma atualizada" });
      }}
      onDelete={(id) => {
        actions.removeClassGroup(id);
        toast.push({ tone: "info", title: "Turma excluída" });
      }}
    />
  );
}
