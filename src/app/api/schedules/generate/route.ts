import { db } from "@/lib/db";
import { handleApiError, jsonOk, parseJsonBody } from "@/lib/api-helpers";
import { requireAuth } from "@/lib/auth";
import { generate } from "@/lib/scheduler";
import type { GenerateResult } from "@/lib/kronos/types";
import { z } from "zod";
import { buildGenerationContext } from "../context-builder";

export const runtime = "nodejs";
export const maxDuration = 60;

const generateInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await parseJsonBody(request, generateInputSchema);

    const context = await buildGenerationContext();
    const result: GenerateResult = generate(context);

    if (!result.ok) {
      return jsonOk(result);
    }

    const name = body.name?.trim() || `Horario gerado em ${new Date().toLocaleString("pt-BR")}`;

    const schedule = await db.$transaction(async (tx) => {
      const created = await tx.schedule.create({
        data: { name, status: "DRAFT", version: 1 },
      });
      await tx.scheduleEntry.createMany({
        data: result.entries.map((entry) => ({
          scheduleId: created.id,
          classGroupId: entry.classGroupId,
          subjectId: entry.subjectId,
          teacherId: entry.teacherId,
          periodId: entry.periodId,
          dayOfWeek: entry.dayOfWeek,
          lessonNumber: entry.lessonNumber,
        })),
      });
      return created;
    });

    return jsonOk({ ...result, scheduleId: schedule.id, name: schedule.name }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
