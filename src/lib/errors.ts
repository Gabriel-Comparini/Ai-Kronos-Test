export type ErrorCode = "VALIDATION_ERROR" | "CONFLICT" | "AUTH_ERROR" | "SYSTEM_ERROR";

export interface ErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    details: Record<string, unknown>;
  };
}

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  CONFLICT: 409,
  AUTH_ERROR: 401,
  SYSTEM_ERROR: 500,
};

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    details: Record<string, unknown> = {},
    statusOverride?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = statusOverride ?? STATUS_BY_CODE[code];
    this.details = details;
  }

  toEnvelope(): ErrorEnvelope {
    return {
      error: { code: this.code, message: this.message, details: this.details },
    };
  }
}

export function validationError(message: string, details: Record<string, unknown> = {}): ApiError {
  return new ApiError("VALIDATION_ERROR", message, details);
}

export function conflictError(message: string, details: Record<string, unknown> = {}): ApiError {
  return new ApiError("CONFLICT", message, details);
}

export function authError(message = "Nao autenticado."): ApiError {
  return new ApiError("AUTH_ERROR", message);
}

export function systemError(message = "Erro interno inesperado.", details: Record<string, unknown> = {}): ApiError {
  return new ApiError("SYSTEM_ERROR", message, details);
}

export function notFoundError(resource: string, id: string): ApiError {
  return new ApiError("VALIDATION_ERROR", `${resource} nao encontrado(a).`, { resource, id }, 404);
}

export function notImplementedError(message: string): ApiError {
  return new ApiError("SYSTEM_ERROR", message, {}, 501);
}
