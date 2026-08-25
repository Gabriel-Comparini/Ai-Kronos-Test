"use client";

import { useEffect, useRef } from "react";
import type { AvailabilityStatus, DayOfWeek } from "@/lib/kronos/types";
import { DAY_LABEL, DAY_ORDER, DAY_SHORT } from "./scheduler-client";
import { cn } from "./utils";

export const STATUS_LABEL: Record<AvailabilityStatus, string> = {
  AVAILABLE: "Disponível",
  UNAVAILABLE: "Indisponível",
  BUSY: "Ocupado",
  RESTRICTED: "Restrito",
};

export const STATUS_ORDER: AvailabilityStatus[] = [
  "AVAILABLE",
  "UNAVAILABLE",
  "BUSY",
  "RESTRICTED",
];

const cellTone: Record<AvailabilityStatus, string> = {
  AVAILABLE: "bg-pulse-green/[0.13] hover:bg-pulse-green/[0.22]",
  UNAVAILABLE: "bg-white/[0.04] hover:bg-white/[0.08]",
  BUSY: "bg-coral-red/[0.15] hover:bg-coral-red/[0.24]",
  RESTRICTED: "bg-iris-violet/[0.17] hover:bg-iris-violet/[0.26]",
};

const dotTone: Record<AvailabilityStatus, string> = {
  AVAILABLE: "bg-pulse-green",
  UNAVAILABLE: "bg-smoke",
  BUSY: "bg-coral-red",
  RESTRICTED: "bg-iris-violet",
};

export function AvailabilityLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Legenda de disponibilidade">
      {STATUS_ORDER.map((status) => (
        <li key={status} className="flex items-center gap-1.5 text-caption text-fog">
          <span className={cn("size-2 rounded-full", dotTone[status])} aria-hidden />
          {STATUS_LABEL[status]}
        </li>
      ))}
    </ul>
  );
}

interface AvailabilityGridProps {
  lessonsCount: number;
  value: Record<string, AvailabilityStatus>;
  brush: AvailabilityStatus;
  onChange: (next: Record<string, AvailabilityStatus>) => void;
  disabled?: boolean;
}

export function AvailabilityGrid({
  lessonsCount,
  value,
  brush,
  onChange,
  disabled = false,
}: AvailabilityGridProps) {
  const painting = useRef(false);

  useEffect(() => {
    const stop = () => {
      painting.current = false;
    };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, []);

  function statusAt(day: DayOfWeek, lesson: number): AvailabilityStatus {
    return value[`${day}-${lesson}`] ?? "UNAVAILABLE";
  }

  function apply(day: DayOfWeek, lesson: number) {
    if (disabled) return;
    const key = `${day}-${lesson}`;
    if (value[key] === brush) return;
    onChange({ ...value, [key]: brush });
  }

  function applyColumn(day: DayOfWeek) {
    if (disabled) return;
    const next = { ...value };
    for (let lesson = 1; lesson <= lessonsCount; lesson += 1) {
      next[`${day}-${lesson}`] = brush;
    }
    onChange(next);
  }

  function applyRow(lesson: number) {
    if (disabled) return;
    const next = { ...value };
    for (const day of DAY_ORDER) {
      next[`${day}-${lesson}`] = brush;
    }
    onChange(next);
  }

  return (
    <div className="select-none overflow-x-auto rounded-xl bg-carbon shadow-card">
      <table className="w-full min-w-[620px] border-collapse">
        <caption className="sr-only">
          Grade de disponibilidade semanal: clique ou arraste para pintar com o
          status selecionado.
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="w-14 border-b border-graphite px-2 py-2 text-center text-caption font-medium text-ash"
            >
              Aula
            </th>
            {DAY_ORDER.map((day) => (
              <th key={day} scope="col" className="border-b border-l border-graphite p-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => applyColumn(day)}
                  title={`Aplicar "${STATUS_LABEL[brush]}" em toda a coluna de ${DAY_LABEL[day]}`}
                  className="w-full rounded-md px-2 py-1.5 text-[13px] font-medium text-paper transition-colors hover:bg-white/[0.05] focus-visible:outline-none disabled:opacity-40"
                >
                  {DAY_SHORT[day]}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: lessonsCount }, (_, index) => index + 1).map(
            (lesson) => (
              <tr key={lesson}>
                <th scope="row" className="border-b border-graphite p-1">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => applyRow(lesson)}
                    title={`Aplicar "${STATUS_LABEL[brush]}" em toda a ${lesson}ª aula`}
                    className="num-tabular w-full rounded-md px-1 py-1.5 text-center text-caption text-fog transition-colors hover:bg-white/[0.05] hover:text-paper focus-visible:outline-none disabled:opacity-40"
                  >
                    {lesson}ª
                  </button>
                </th>
                {DAY_ORDER.map((day) => {
                  const status = statusAt(day, lesson);
                  return (
                    <td key={day} className="border-b border-l border-graphite p-1">
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`${DAY_LABEL[day]}, ${lesson}ª aula: ${STATUS_LABEL[status]}`}
                        title={`${DAY_LABEL[day]}, ${lesson}ª aula — ${STATUS_LABEL[status]}`}
                        onPointerDown={(event) => {
                          if (event.pointerType === "mouse") event.preventDefault();
                          painting.current = true;
                          apply(day, lesson);
                        }}
                        onPointerEnter={() => {
                          if (painting.current) apply(day, lesson);
                        }}
                        onClick={() => apply(day, lesson)}
                        className={cn(
                          "flex h-9 w-full items-center justify-center rounded-md transition-colors focus-visible:outline-none disabled:cursor-not-allowed",
                          cellTone[status],
                        )}
                      >
                        <span
                          className={cn("size-2 rounded-full", dotTone[status])}
                          aria-hidden
                        />
                      </button>
                    </td>
                  );
                })}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
