"use client";

import type { ConflictItem, GenerationContext } from "@/lib/kronos/types";
import { IconAlert, IconArrowRight } from "./icons";
import { KIND_CAUSE, KIND_TITLE, resolveEntityNames } from "./scheduler-client";
import { DAY_LABEL } from "./scheduler-client";

export function ConflictList({
  conflicts,
  ctx,
}: {
  conflicts: ConflictItem[];
  ctx: GenerationContext;
}) {
  if (conflicts.length === 0) return null;

  return (
    <ul className="flex flex-col gap-2" aria-label="Conflitos encontrados">
      {conflicts.map((conflict, index) => {
        const involved = resolveEntityNames(ctx, conflict.entityIds);
        return (
          <li
            key={`${conflict.kind}-${index}`}
            className="rounded-lg border border-coral-red/25 bg-coral-red/[0.06] p-3.5"
          >
            <div className="flex gap-2.5">
              <IconAlert width={15} height={15} className="mt-0.5 shrink-0 text-coral-red" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-paper">
                  {KIND_TITLE[conflict.kind]}
                </p>
                <p className="mt-1 text-body-sm text-mist">{conflict.message}</p>
                <p className="mt-1.5 text-caption text-fog">
                  <span className="text-ash">Causa: </span>
                  {KIND_CAUSE[conflict.kind]}
                </p>
                {involved.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-caption text-ash">Envolvidos:</span>
                    {involved.map((name) => (
                      <span
                        key={name}
                        className="rounded-[4px] bg-white/[0.05] px-1.5 py-0.5 text-caption text-mist"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
                {conflict.suggestion && (
                  <p className="mt-2 flex items-start gap-1.5 text-caption text-mist">
                    <IconArrowRight
                      width={12}
                      height={12}
                      className="mt-0.5 shrink-0 text-fog"
                    />
                    <span>
                      <span className="text-ash">Sugestão: </span>
                      {conflict.suggestion}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function SlotConflictFeedback({
  slotLabel,
  children,
}: {
  slotLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-coral-red/25 bg-coral-red/[0.06] p-4"
    >
      <p className="flex items-center gap-2 text-[13px] font-medium text-paper">
        <IconAlert className="text-coral-red" />
        Movimento não permitido
        {slotLabel && (
          <span className="font-normal text-fog">— destino: {slotLabel}</span>
        )}
      </p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function describeSlot(dayOfWeek: number, lessonNumber: number): string {
  const label =
    DAY_LABEL[dayOfWeek as keyof typeof DAY_LABEL] ?? "Dia inválido";
  return `${label}, ${lessonNumber}ª aula`;
}
