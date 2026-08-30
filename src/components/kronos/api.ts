"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AvailabilityStatus,
  ConflictItem,
  DayOfWeek,
  GenerationContext,
  ScheduleEntryDTO,
  ScheduleStatus,
} from "@/lib/kronos/types";

export class ApiError extends Error {
  status: number;
  code: string;
  conflicts?: ConflictItem[];

  constructor(status: number, code: string, message: string, conflicts?: ConflictItem[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.conflicts = conflicts;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });

  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    window.location.href = "/login";
    throw new ApiError(401, "AUTH_ERROR", "Sessão expirada.");
  }

  if (!res.ok) {
    let code = "SYSTEM_ERROR";
    let message = "Não foi possível concluir a operação.";
    let conflicts: ConflictItem[] | undefined;
    try {
      const data = (await res.json()) as {
        error?: { code?: string; message?: string; details?: { conflicts?: ConflictItem[] } };
      };
      if (data.error?.code) code = data.error.code;
      if (data.error?.message) message = data.error.message;
      if (data.error?.details?.conflicts) conflicts = data.error.details.conflicts;
    } catch {
      // resposta sem envelope: mantém padrão
    }
    throw new ApiError(res.status, code, message, conflicts);
  }

  return (await res.json()) as T;
}

export const api = {
  get: <T>(url: string) => request<T>(url),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: "PUT", body: body === undefined ? undefined : JSON.stringify(body) }),
  del: <T>(url: string) => request<T>(url, { method: "DELETE" }),
};

export function useApi<T>(url: string | null): {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!url) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<T>(url)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        if (err instanceof ApiError) setError(err.message);
        else setError("Falha de conexão com o servidor.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [url, tick]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  return { data, loading, error, refetch };
}

export interface CourseDTO {
  id: string;
  name: string;
  code: string;
  createdAt: string;
  classGroupsCount: number;
  subjectsCount: number;
}

export interface ClassGroupDTO {
  id: string;
  name: string;
  courseId: string;
  course: { id: string; name: string; code: string };
  periodId: string;
  period: { id: string; number: number; name: string } | null;
  entriesCount: number;
}

export interface PeriodDTO {
  id: string;
  number: number;
  name: string;
  lessonsCount: number;
}

export interface SubjectDTO {
  id: string;
  name: string;
  code: string;
  courseId: string;
  weeklyLessons: number;
  teacherId: string | null;
  teacherName: string | null;
  entriesCount: number;
}

export interface TeacherDTO {
  id: string;
  name: string;
  email: string | null;
  createdAt: string;
  availabilityCount: number;
  subjectsCount: number;
  entriesCount: number;
}

export interface AvailabilitySlotDTO {
  id: string;
  teacherId: string;
  dayOfWeek: number;
  lessonNumber: number;
  status: AvailabilityStatus;
  note: string | null;
}

export interface ScheduleSummaryDTO {
  id: string;
  name: string;
  status: ScheduleStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  entriesCount: number;
}

export interface ScheduleDetailDTO {
  id: string;
  name: string;
  status: ScheduleStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  entries: ScheduleEntryDTO[];
}

export interface GenerateResponse {
  ok: boolean;
  scheduleId?: string;
  name?: string;
  entries: ScheduleEntryDTO[];
  conflicts: ConflictItem[];
  stats: { placed: number; required: number; teachersUsed: number };
}

export type { AvailabilityStatus, ConflictItem, DayOfWeek, GenerationContext, ScheduleEntryDTO, ScheduleStatus };
