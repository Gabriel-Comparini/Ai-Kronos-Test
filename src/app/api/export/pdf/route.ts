import { z } from "zod";
import { db } from "../../../../lib/db";
import { getSession } from "../../../../lib/session";
import { authError, ApiError } from "../../../../lib/errors";
import type { DayOfWeek, ScheduleEntryDTO } from "../../../../lib/kronos/types";
import { buildPdfDocumentModel } from "../../../../lib/pdf/grid";
import { buildPdfFilename, generateSchedulePdf, PDF_CONTENT_TYPE } from "../../../../lib/pdf/export-pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  scheduleId: z.string().min(1, "scheduleId e obrigatorio."),
  scope: z.enum(["course", "period", "teacher", "full"]),
  targetId: z.string().min(1).optional(),
});

function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return Response.json(err.toEnvelope(), { status: err.status });
  }
  console.error("[kronos][export-pdf] erro interno nao tratado");
  return Response.json(
    {
      error: {
        code: "SYSTEM_ERROR" as const,
        message: "Erro interno inesperado.",
        details: {},
      },
    },
    { status: 500 },
  );
}

async function requireSession(): Promise<void> {
  const session = await getSession();
  if (!session.isLoggedIn || !session.username) {
    throw authError();
  }
}

function toEntryDto(row: {
  id: string;
  scheduleId: string;
  classGroupId: string;
  periodId: string;
  subjectId: string;
  teacherId: string;
  dayOfWeek: number;
  lessonNumber: number;
  subject: { name: string; courseId: string };
  teacher: { name: string };
}): ScheduleEntryDTO | null {
  const day = row.dayOfWeek;
  if (day < 1 || day > 6) return null;
  return {
    id: row.id,
    scheduleId: row.scheduleId,
    courseId: row.subject.courseId,
    classGroupId: row.classGroupId,
    periodId: row.periodId,
    subjectId: row.subjectId,
    subjectName: row.subject.name,
    teacherId: row.teacherId,
    teacherName: row.teacher.name,
    dayOfWeek: day as DayOfWeek,
    lessonNumber: row.lessonNumber,
  };
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireSession();

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ApiError("VALIDATION_ERROR", "Corpo da requisicao invalido: JSON esperado.");
    }
    const parsed = bodySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new ApiError("VALIDATION_ERROR", "Dados invalidos para exportacao de PDF.", {
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    const { scheduleId, scope, targetId } = parsed.data;

    const schedule = await db.schedule.findUnique({ where: { id: scheduleId } });
    if (!schedule) {
      throw new ApiError("VALIDATION_ERROR", "Horario nao encontrado(a).", { id: scheduleId }, 404);
    }

    const [entryRows, courses, classGroups, periods, teachers] = await Promise.all([
      db.scheduleEntry.findMany({
        where: { scheduleId },
        orderBy: [{ dayOfWeek: "asc" }, { lessonNumber: "asc" }],
        include: {
          subject: { select: { name: true, courseId: true } },
          teacher: { select: { name: true } },
        },
      }),
      db.course.findMany({ select: { id: true, name: true, code: true } }),
      db.classGroup.findMany({ select: { id: true, name: true, courseId: true } }),
      db.period.findMany({
        select: { id: true, number: true, name: true, lessonsCount: true },
        orderBy: { number: "asc" },
      }),
      db.teacher.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    ]);

    const entries = entryRows
      .map(toEntryDto)
      .filter((entry): entry is ScheduleEntryDTO => entry !== null);

    const model = buildPdfDocumentModel({
      scope,
      schedule: {
        id: schedule.id,
        name: schedule.name,
        status: schedule.status,
        version: schedule.version,
      },
      entries,
      courses,
      classGroups,
      periods,
      teachers,
      targetId: targetId ?? null,
    });

    const pdfBuffer = await generateSchedulePdf(model);

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": PDF_CONTENT_TYPE,
        "Content-Disposition": `inline; filename="${buildPdfFilename(scope, schedule.name)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
