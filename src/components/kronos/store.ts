"use client";

import { useSyncExternalStore } from "react";
import type {
  AvailabilityStatus,
  ScheduleEntryDTO,
  ScheduleStatus,
} from "@/lib/kronos/types";
import {
  createSeedState,
  type ClassGroupRecord,
  type CourseRecord,
  type KronosState,
  type PeriodRecord,
  type ScheduleRecord,
  type SubjectRecord,
  type TeacherRecord,
} from "./seed";
import { uid } from "./utils";

const STORAGE_KEY = "kronos:data:v1";

let state: KronosState = createSeedState();
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function commit(next: KronosState) {
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // armazenamento indisponível: segue apenas em memória
  }
  emit();
}

function update(mutate: (draft: KronosState) => KronosState) {
  commit(mutate(state));
}

export function hydrateStore() {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as KronosState;
    if (
      Array.isArray(parsed.courses) &&
      Array.isArray(parsed.periods) &&
      Array.isArray(parsed.teachers)
    ) {
      state = parsed;
      emit();
    }
  } catch {
    // dados corrompidos: mantém seed
  }
}

export function resetStore() {
  hydrated = true;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignora
  }
  state = createSeedState();
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const sortCache = new WeakMap<
  (a: never, b: never) => number,
  { src: unknown; out: unknown }
>();

function makeSortedSlice<T>(
  pick: (s: KronosState) => T[],
  compare: (a: T, b: T) => number,
) {
  const seed = createSeedState();
  const seedSorted = pick(seed).slice().sort(compare);
  let lastSrc: T[] | null = null;
  let lastOut: T[] = [];
  const getSnapshot = () => {
    const src = pick(state);
    if (lastSrc !== src) {
      lastSrc = src;
      lastOut = src.slice().sort(compare);
    }
    return lastOut;
  };
  const getServerSnapshot = () => seedSorted;
  return [subscribe, getSnapshot, getServerSnapshot] as const;
}

const byPeriodNumber = (a: PeriodRecord, b: PeriodRecord) => a.number - b.number;
const byRecentSchedule = (a: ScheduleRecord, b: ScheduleRecord) =>
  b.updatedAt.localeCompare(a.updatedAt);

function makeSlice<T>(pick: (s: KronosState) => T) {
  const seed = createSeedState();
  const getServerSnapshot = () => pick(seed);
  const getSnapshot = () => pick(state);
  return [subscribe, getSnapshot, getServerSnapshot] as const;
}

const coursesSlice = makeSlice((s) => s.courses);
const classGroupsSlice = makeSlice((s) => s.classGroups);
const periodsSlice = makeSortedSlice((s) => s.periods, byPeriodNumber);
const subjectsSlice = makeSlice((s) => s.subjects);
const teachersSlice = makeSlice((s) => s.teachers);
const availabilitySlice = makeSlice((s) => s.availability);
const schedulesSlice = makeSortedSlice((s) => s.schedules, byRecentSchedule);

const readySlice = [
  subscribe,
  () => hydrated,
  () => false,
] as const;

export function useKronosReady(): boolean {
  return useSyncExternalStore(...readySlice);
}

export function useCourses(): CourseRecord[] {
  return useSyncExternalStore(...coursesSlice);
}

export function useClassGroups(): ClassGroupRecord[] {
  return useSyncExternalStore(...classGroupsSlice);
}

export function usePeriods(): PeriodRecord[] {
  return useSyncExternalStore(...periodsSlice);
}

export function useSubjects(): SubjectRecord[] {
  return useSyncExternalStore(...subjectsSlice);
}

export function useTeachers(): TeacherRecord[] {
  return useSyncExternalStore(...teachersSlice);
}

export function useAvailability() {
  return useSyncExternalStore(...availabilitySlice);
}

export function useSchedules(): ScheduleRecord[] {
  return useSyncExternalStore(...schedulesSlice);
}

function nowIso(): string {
  return new Date().toISOString();
}

export const actions = {
  addCourse(input: { name: string; code: string }): CourseRecord {
    const course: CourseRecord = {
      id: uid("crs"),
      ...input,
      createdAt: nowIso(),
    };
    update((s) => ({ ...s, courses: [...s.courses, course] }));
    return course;
  },
  updateCourse(id: string, patch: Partial<Pick<CourseRecord, "name" | "code">>) {
    update((s) => ({
      ...s,
      courses: s.courses.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  },
  removeCourse(id: string) {
    update((s) => ({
      ...s,
      courses: s.courses.filter((c) => c.id !== id),
      classGroups: s.classGroups.filter((g) => g.courseId !== id),
      subjects: s.subjects.filter((sub) => sub.courseId !== id),
    }));
  },

  addClassGroup(input: { name: string; courseId: string }): ClassGroupRecord {
    const group: ClassGroupRecord = { id: uid("tg"), ...input };
    update((s) => ({ ...s, classGroups: [...s.classGroups, group] }));
    return group;
  },
  updateClassGroup(
    id: string,
    patch: Partial<Pick<ClassGroupRecord, "name" | "courseId">>,
  ) {
    update((s) => ({
      ...s,
      classGroups: s.classGroups.map((g) =>
        g.id === id ? { ...g, ...patch } : g,
      ),
    }));
  },
  removeClassGroup(id: string) {
    update((s) => ({
      ...s,
      classGroups: s.classGroups.filter((g) => g.id !== id),
    }));
  },

  updatePeriod(
    id: string,
    patch: Partial<Pick<PeriodRecord, "name" | "lessonsCount">>,
  ) {
    update((s) => ({
      ...s,
      periods: s.periods.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  },

  addSubject(input: Omit<SubjectRecord, "id">): SubjectRecord {
    const subject: SubjectRecord = { id: uid("sub"), ...input };
    update((s) => ({ ...s, subjects: [...s.subjects, subject] }));
    return subject;
  },
  updateSubject(id: string, patch: Partial<Omit<SubjectRecord, "id">>) {
    update((s) => ({
      ...s,
      subjects: s.subjects.map((sub) =>
        sub.id === id ? { ...sub, ...patch } : sub,
      ),
    }));
  },
  removeSubject(id: string) {
    update((s) => ({
      ...s,
      subjects: s.subjects.filter((sub) => sub.id !== id),
    }));
  },

  addTeacher(input: { name: string; email: string | null }): TeacherRecord {
    const teacher: TeacherRecord = {
      id: uid("tch"),
      ...input,
      createdAt: nowIso(),
    };
    update((s) => ({
      ...s,
      teachers: [...s.teachers, teacher],
      availability: { ...s.availability, [teacher.id]: {} },
    }));
    return teacher;
  },
  updateTeacher(id: string, patch: Partial<Pick<TeacherRecord, "name" | "email">>) {
    update((s) => ({
      ...s,
      teachers: s.teachers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  },
  removeTeacher(id: string) {
    update((s) => {
      const availability = { ...s.availability };
      delete availability[id];
      return {
        ...s,
        teachers: s.teachers.filter((t) => t.id !== id),
        availability,
        subjects: s.subjects.map((sub) =>
          sub.teacherId === id ? { ...sub, teacherId: null } : sub,
        ),
      };
    });
  },

  setAvailability(teacherId: string, map: Record<string, AvailabilityStatus>) {
    update((s) => ({
      ...s,
      availability: { ...s.availability, [teacherId]: map },
    }));
  },

  addSchedule(name: string, entries: ScheduleEntryDTO[]): ScheduleRecord {
    const schedule: ScheduleRecord = {
      id: uid("sch"),
      name,
      status: "DRAFT",
      version: 1,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      entries: entries.map((entry) => ({ ...entry, scheduleId: undefined })),
    };
    update((s) => ({ ...s, schedules: [schedule, ...s.schedules] }));
    return schedule;
  },
  saveScheduleEntries(id: string, entries: ScheduleEntryDTO[]) {
    update((s) => ({
      ...s,
      schedules: s.schedules.map((sch) =>
        sch.id === id
          ? {
              ...sch,
              entries: entries.map((entry) => ({ ...entry, scheduleId: id })),
              version: sch.version + 1,
              updatedAt: nowIso(),
            }
          : sch,
      ),
    }));
  },
  renameSchedule(id: string, name: string) {
    update((s) => ({
      ...s,
      schedules: s.schedules.map((sch) =>
        sch.id === id ? { ...sch, name, updatedAt: nowIso() } : sch,
      ),
    }));
  },
  setScheduleStatus(id: string, status: ScheduleStatus) {
    update((s) => ({
      ...s,
      schedules: s.schedules.map((sch) =>
        sch.id === id ? { ...sch, status, updatedAt: nowIso() } : sch,
      ),
    }));
  },
  removeSchedule(id: string) {
    update((s) => ({
      ...s,
      schedules: s.schedules.filter((sch) => sch.id !== id),
    }));
  },
};
