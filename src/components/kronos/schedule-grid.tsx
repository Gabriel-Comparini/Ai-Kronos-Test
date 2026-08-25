"use client";

import { useRef, useState, type DragEvent } from "react";
import type { DayOfWeek, ScheduleEntryDTO, SlotRef } from "@/lib/kronos/types";
import { DAY_ORDER, DAY_SHORT } from "./scheduler-client";
import { cn } from "./utils";

interface ScheduleGridProps {
  lessonsCount: number;
  entries: ScheduleEntryDTO[];
  adjust?: boolean;
  caption: string;
  onMove?: (
    entryId: string,
    target: SlotRef,
  ) => { ok: boolean; conflicts: unknown[] };
  onRejectedMove?: (entryId: string, target: SlotRef) => void;
  onRequestMoveDialog?: (entryId: string) => void;
  conflictEntryIds?: ReadonlySet<string>;
  secondaryMode?: "teacher" | "group";
  groupNames?: Record<string, string>;
}

function slotKey(day: DayOfWeek, lesson: number): string {
  return `${day}-${lesson}`;
}

export function ScheduleGrid({
  lessonsCount,
  entries,
  adjust = false,
  caption,
  onMove,
  onRejectedMove,
  onRequestMoveDialog,
  conflictEntryIds,
  secondaryMode = "teacher",
  groupNames,
}: ScheduleGridProps) {
  function secondaryLabel(entry: ScheduleEntryDTO): string {
    if (secondaryMode === "group") {
      return groupNames?.[entry.classGroupId] ?? "";
    }
    return entry.teacherName;
  }

  const [dragId, setDragId] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const shakeTimer = useRef<number | null>(null);

  function clearDrag() {
    setDragId(null);
    setOverKey(null);
  }

  function handleDrop(event: DragEvent<HTMLTableCellElement>, target: SlotRef) {
    event.preventDefault();
    const id = dragId ?? event.dataTransfer.getData("text/plain");
    clearDrag();
    if (!id || !onMove) return;
    const result = onMove(id, target);
    if (!result.ok) {
      onRejectedMove?.(id, target);
      setShakeKey(slotKey(target.dayOfWeek, target.lessonNumber));
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
      shakeTimer.current = window.setTimeout(() => setShakeKey(null), 450);
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl bg-carbon shadow-card">
      <table className="w-full min-w-[660px] border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="w-14 border-b border-graphite px-2 py-3 text-center text-caption font-medium text-ash"
            >
              Aula
            </th>
            {DAY_ORDER.map((day) => (
              <th
                key={day}
                scope="col"
                className="border-b border-l border-graphite px-2 py-3 text-[13px] font-medium text-paper"
              >
                {DAY_SHORT[day]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: lessonsCount }, (_, index) => index + 1).map(
            (lesson) => (
              <tr key={lesson}>
                <th
                  scope="row"
                  className="num-tabular border-b border-graphite px-2 py-1.5 text-center text-caption text-fog"
                >
                  {lesson}ª
                </th>
                {DAY_ORDER.map((day) => {
                  const key = slotKey(day, lesson);
                  const entry = entries.find(
                    (e) => e.dayOfWeek === day && e.lessonNumber === lesson,
                  );
                  const isOver = overKey === key;
                  const flagged = entry ? conflictEntryIds?.has(entry.id) : false;

                  return (
                    <td
                      key={key}
                      className={cn(
                        "min-w-[92px] border-b border-l border-graphite p-1 align-top",
                        shakeKey === key && "animate-shake",
                      )}
                      onDragOver={(event) => {
                        if (!adjust || !dragId) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        setOverKey(key);
                      }}
                      onDragLeave={() =>
                        setOverKey((current) => (current === key ? null : current))
                      }
                      onDrop={(event) =>
                        handleDrop(event, {
                          dayOfWeek: day,
                          lessonNumber: lesson,
                        })
                      }
                    >
                      {!entry && adjust ? (
                        <div
                          aria-hidden
                          className={cn(
                            "min-h-[46px] rounded-md border border-dashed transition-colors",
                            isOver && dragId
                              ? "border-mist/50 bg-white/[0.04]"
                              : "border-transparent",
                            dragId && !isOver && "border-graphite",
                          )}
                        />
                      ) : null}

                      {entry ? (
                        adjust ? (
                          <button
                            type="button"
                            draggable
                            onDragStart={(event) => {
                              event.dataTransfer.setData("text/plain", entry.id);
                              event.dataTransfer.effectAllowed = "move";
                              setDragId(entry.id);
                            }}
                            onDragEnd={clearDrag}
                            onClick={() => onRequestMoveDialog?.(entry.id)}
                            title={`${entry.subjectName} — ${secondaryLabel(entry)}. Clique para mover ou arraste para outro horário.`}
                            className={cn(
                              "block h-full w-full cursor-grab rounded-md p-2 text-left transition-colors active:cursor-grabbing",
                              flagged
                                ? "bg-coral-red/[0.14] hover:bg-coral-red/[0.2]"
                                : "bg-white/[0.04] hover:bg-white/[0.07]",
                              dragId === entry.id && "opacity-40",
                              isOver && dragId === entry.id && "ring-1 ring-mist/40",
                            )}
                          >
                            <span className="block text-[13px] font-medium leading-tight text-paper">
                              {entry.subjectName}
                            </span>
                            <span className="mt-0.5 block truncate text-caption leading-tight text-fog">
                              {secondaryLabel(entry)}
                            </span>
                          </button>
                        ) : (
                          <div
                            className={cn(
                              "min-h-[46px] rounded-md p-2",
                              flagged ? "bg-coral-red/[0.14]" : "bg-white/[0.035]",
                            )}
                          >
                            <p className="text-[13px] font-medium leading-tight text-paper">
                              {entry.subjectName}
                            </p>
                            <p className="mt-0.5 truncate text-caption leading-tight text-fog">
                              {secondaryLabel(entry)}
                            </p>
                          </div>
                        )
                      ) : null}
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
