"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormControl,
  IconButton,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  Skeleton,
} from "./ui";
import { IconPencil, IconPlus, IconTrash } from "./icons";

export interface CrudField {
  key: string;
  label: string;
  type: "text" | "number" | "email" | "select";
  required?: boolean;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  options?: Array<{ value: string; label: string }>;
}

export interface CrudColumn<T> {
  header: string;
  render: (item: T) => ReactNode;
  primary?: boolean;
  hideOnMobile?: boolean;
}

interface EntityCrudProps<T extends { id: string }> {
  title: string;
  description?: string;
  newLabel: string;
  items: T[];
  ready: boolean;
  error?: string | null;
  onRetry?: () => void;
  columns: CrudColumn<T>[];
  fields: CrudField[];
  searchKeys?: Array<keyof T & string>;
  toolbar?: ReactNode;
  emptyTitle: string;
  emptyDescription: string;
  deleteMessage: (item: T) => string;
  onCreate: (values: Record<string, string>) => Promise<void>;
  onUpdate: (id: string, values: Record<string, string>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  extraRowActions?: (item: T) => ReactNode;
}

type FormErrors = Record<string, string | undefined>;

function initialValues<T extends { id: string }>(
  fields: CrudField[],
  item: T | null,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of fields) {
    if (item) {
      const raw = (item as Record<string, unknown>)[field.key];
      values[field.key] = raw === null || raw === undefined ? "" : String(raw);
    } else if (field.type === "select") {
      values[field.key] = field.options?.[0]?.value ?? "";
    } else {
      values[field.key] = field.type === "number" ? "1" : "";
    }
  }
  return values;
}

export function EntityCrud<T extends { id: string }>({
  title,
  description,
  newLabel,
  items,
  ready,
  error,
  onRetry,
  columns,
  fields,
  searchKeys,
  toolbar,
  emptyTitle,
  emptyDescription,
  deleteMessage,
  onCreate,
  onUpdate,
  onDelete,
  extraRowActions,
}: EntityCrudProps<T>) {
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<T | null>(null);
  const [deletingNow, setDeletingNow] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchKeys || searchKeys.length === 0) return items;
    return items.filter((item) =>
      searchKeys.some((key) =>
        String(item[key] ?? "").toLowerCase().includes(q),
      ),
    );
  }, [items, query, searchKeys]);

  function openCreate() {
    setEditing(null);
    setValues(initialValues(fields, null));
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(item: T) {
    setEditing(item);
    setValues(initialValues(fields, item));
    setErrors({});
    setFormOpen(true);
  }

  async function submit() {
    const nextErrors: FormErrors = {};
    for (const field of fields) {
      const value = (values[field.key] ?? "").trim();
      if (field.required && !value) {
        nextErrors[field.key] = "Informe este campo.";
        continue;
      }
      if (field.type === "number") {
        const num = Number(value);
        if (!value || Number.isNaN(num)) {
          nextErrors[field.key] = "Informe um número válido.";
        } else if (field.min !== undefined && num < field.min) {
          nextErrors[field.key] = `Mínimo de ${field.min}.`;
        } else if (field.max !== undefined && num > field.max) {
          nextErrors[field.key] = `Máximo de ${field.max}.`;
        }
      }
      if (field.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        nextErrors[field.key] = "Informe um e-mail válido.";
      }
    }
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    const payload: Record<string, string> = {};
    for (const field of fields) {
      payload[field.key] = (values[field.key] ?? "").trim();
    }

    setSaving(true);
    try {
      if (editing) await onUpdate(editing.id, payload);
      else await onCreate(payload);
      setFormOpen(false);
    } catch {
      // erro já comunicado pela página via toast; modal permanece aberto
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingNow(true);
    try {
      await onDelete(deleting.id);
      setDeleting(null);
    } catch {
      // erro já comunicado pela página via toast
    } finally {
      setDeletingNow(false);
    }
  }

  const hasData = ready && filtered.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button variant="primary" onClick={openCreate}>
            <IconPlus />
            {newLabel}
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {searchKeys && (
          <SearchInput
            label={`Buscar em ${title.toLowerCase()}`}
            placeholder="Buscar…"
            value={query}
            onChange={setQuery}
          />
        )}
        {toolbar}
      </div>

      {error ? (
        <ErrorState description={error} onRetry={onRetry} />
      ) : !ready ? (
        <div className="rounded-xl bg-carbon p-4 shadow-card">
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </div>
      ) : !hasData ? (
        <div className="rounded-xl bg-carbon shadow-card">
          <EmptyState
            title={query ? "Nenhum resultado" : emptyTitle}
            description={
              query
                ? "Ajuste a busca para encontrar o que procura."
                : emptyDescription
            }
            action={
              !query ? (
                <Button variant="primary" onClick={openCreate}>
                  <IconPlus />
                  {newLabel}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          {/* Tabela — desktop */}
          <div className="hidden overflow-hidden rounded-xl bg-carbon shadow-card md:block">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-graphite">
                  {columns.map((column) => (
                    <th
                      key={column.header}
                      scope="col"
                      className="px-4 py-3 text-caption font-medium uppercase tracking-[0.06em] text-ash"
                    >
                      {column.header}
                    </th>
                  ))}
                  <th scope="col" className="w-28 px-4 py-3">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-graphite/60 transition-colors last:border-b-0 hover:bg-white/[0.02]"
                  >
                    {columns.map((column, columnIndex) => (
                      <td key={column.header} className="px-4 py-3 align-middle">
                        {column.render(item)}
                      </td>
                    ))}
                    <td className="px-4 py-3 align-middle">
                      <div className="flex justify-end gap-0.5">
                        {extraRowActions?.(item)}
                        <IconButton label="Editar" onClick={() => openEdit(item)}>
                          <IconPencil />
                        </IconButton>
                        <IconButton
                          label="Excluir"
                          tone="danger"
                          onClick={() => setDeleting(item)}
                        >
                          <IconTrash />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartões — mobile */}
          <ul className="flex flex-col gap-2 md:hidden">
            {filtered.map((item) => (
              <li key={item.id} className="rounded-xl bg-carbon p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {columns
                      .filter((c) => c.primary)
                      .map((column) => (
                        <div key={column.header}>{column.render(item)}</div>
                      ))}
                  </div>
                  <div className="flex gap-0.5">
                    {extraRowActions?.(item)}
                    <IconButton label="Editar" onClick={() => openEdit(item)}>
                      <IconPencil />
                    </IconButton>
                    <IconButton
                      label="Excluir"
                      tone="danger"
                      onClick={() => setDeleting(item)}
                    >
                      <IconTrash />
                    </IconButton>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-graphite/60 pt-3">
                  {columns
                    .filter((c) => !c.primary)
                    .map((column) => (
                      <div key={column.header} className="min-w-0">
                        <dt className="text-[11px] uppercase tracking-[0.06em] text-ash">
                          {column.header}
                        </dt>
                        <dd className="mt-0.5 truncate">{column.render(item)}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
          </ul>

          <p className="text-caption text-ash num-tabular">
            {filtered.length} de {items.length} registro(s)
          </p>
        </>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Editar ${title.toLowerCase()}` : newLabel}
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button variant="primary" loading={saving} onClick={submit}>
              {editing ? "Salvar alterações" : "Criar"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          {fields.map((field) => (
            <FormControl
              key={field.key}
              label={field.label}
              required={field.required}
              error={errors[field.key]}
              hint={field.hint}
            >
              {(ids) =>
                field.type === "select" ? (
                  <Select
                    id={ids.fieldId}
                    aria-describedby={ids.descId}
                    invalid={Boolean(errors[field.key])}
                    value={values[field.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [field.key]: e.target.value }))
                    }
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id={ids.fieldId}
                    aria-describedby={ids.descId}
                    type={field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
                    invalid={Boolean(errors[field.key])}
                    placeholder={field.placeholder}
                    min={field.min}
                    max={field.max}
                    value={values[field.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [field.key]: e.target.value }))
                    }
                  />
                )
              }
            </FormControl>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Confirmar exclusão"
        message={deleting ? deleteMessage(deleting) : ""}
        loading={deletingNow}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
