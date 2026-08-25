import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { ApiError, validationError } from "@/lib/errors";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

function prismaErrorResponse(error: Prisma.PrismaClientKnownRequestError): NextResponse {
  if (error.code === "P2002") {
    const apiError = new ApiError(
      "CONFLICT",
      "Registro duplicado: ja existe um registro com esses valores unicos.",
      { target: error.meta?.target ?? [] },
    );
    return NextResponse.json(apiError.toEnvelope(), { status: apiError.status });
  }
  if (error.code === "P2003") {
    const apiError = new ApiError(
      "CONFLICT",
      "Operacao bloqueada: existem registros vinculados a este item.",
      { target: error.meta?.field_name ?? null },
    );
    return NextResponse.json(apiError.toEnvelope(), { status: apiError.status });
  }
  if (error.code === "P2025") {
    const apiError = new ApiError("VALIDATION_ERROR", "Registro nao encontrado(a).", {}, 404);
    return NextResponse.json(apiError.toEnvelope(), { status: apiError.status });
  }
  console.error("[kronos] erro de banco:", error.code);
  return systemErrorResponse();
}

function systemErrorResponse(): NextResponse {
  const envelope = {
    error: {
      code: "SYSTEM_ERROR" as const,
      message: "Erro interno inesperado.",
      details: {},
    },
  };
  return NextResponse.json(envelope, { status: 500 });
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(err.toEnvelope(), { status: err.status });
  }
  if (err instanceof ZodError) {
    const envelope = {
      error: {
        code: "VALIDATION_ERROR" as const,
        message: "Dados invalidos.",
        details: { issues: err.flatten().fieldErrors },
      },
    };
    return NextResponse.json(envelope, { status: 400 });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return prismaErrorResponse(err);
  }
  console.error("[kronos] erro interno nao tratado");
  return systemErrorResponse();
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw validationError("Corpo da requisicao invalido: JSON esperado.");
  }
  return schema.parse(raw);
}
