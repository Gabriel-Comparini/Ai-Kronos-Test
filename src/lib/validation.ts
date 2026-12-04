import { z } from "zod";

export const availabilityStatusSchema = z.enum(["AVAILABLE", "UNAVAILABLE", "BUSY", "RESTRICTED"]);

export const scheduleStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const dayOfWeekSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const lessonNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(12, { message: "lessonNumber deve estar entre 1 e 12" });

const nonEmptyString = (max: number) => z.string().trim().min(1).max(max);
const optionalNullableString = (max: number) =>
  z.union([nonEmptyString(max), z.null(), z.literal("")]).transform((v) => (v === "" ? null : v));

export const loginSchema = z.object({
  username: nonEmptyString(120),
  password: z.string().min(1).max(200),
});

export const courseCreateSchema = z.object({
  name: nonEmptyString(120),
  code: nonEmptyString(30),
});

export const coursePatchSchema = z.object({
  name: nonEmptyString(120).optional(),
  code: nonEmptyString(30).optional(),
});

export const classGroupCreateSchema = z.object({
  name: nonEmptyString(120),
  courseId: nonEmptyString(64),
  periodId: nonEmptyString(64),
});

export const classGroupPatchSchema = z.object({
  name: nonEmptyString(120).optional(),
  courseId: nonEmptyString(64).optional(),
  periodId: nonEmptyString(64).optional(),
});

export const periodCreateSchema = z.object({
  number: z.number().int().min(1).max(6),
  name: nonEmptyString(80),
  lessonsCount: z.number().int().min(1).max(12).optional().default(6),
});

export const periodPatchSchema = z.object({
  name: nonEmptyString(80).optional(),
  lessonsCount: z.number().int().min(1).max(12).optional(),
});

export const subjectCreateSchema = z.object({
  name: nonEmptyString(120),
  code: nonEmptyString(30),
  courseId: nonEmptyString(64),
  weeklyLessons: z.number().int().min(1).max(20),
  teacherId: optionalNullableString(64).optional(),
});

export const subjectPatchSchema = z.object({
  name: nonEmptyString(120).optional(),
  code: nonEmptyString(30).optional(),
  weeklyLessons: z.number().int().min(1).max(20).optional(),
  teacherId: optionalNullableString(64).optional(),
});

export const teacherCreateSchema = z.object({
  name: nonEmptyString(120),
  email: optionalNullableString(160).optional(),
});

export const teacherPatchSchema = z.object({
  name: nonEmptyString(120).optional(),
  email: optionalNullableString(160).optional(),
});

export const availabilitySlotSchema = z.object({
  dayOfWeek: dayOfWeekSchema,
  lessonNumber: lessonNumberSchema,
  status: availabilityStatusSchema,
  note: optionalNullableString(200).optional(),
});

export const availabilityPutSchema = z
  .object({
    slots: z.array(availabilitySlotSchema).max(6 * 12),
  })
  .refine(
    ({ slots }) => {
      const seen = new Set<string>();
      for (const slot of slots) {
        const key = `${slot.dayOfWeek}-${slot.lessonNumber}`;
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    },
    { message: "Grade contem slots duplicados (mesmo dia e numero de aula)" },
  );

export const scheduleCreateSchema = z.object({
  name: nonEmptyString(120).optional(),
  status: scheduleStatusSchema.optional(),
  sourceScheduleId: z.string().trim().min(1).max(64).optional(),
  entries: z
    .array(
      z.object({
        classGroupId: nonEmptyString(64),
        subjectId: nonEmptyString(64),
        teacherId: nonEmptyString(64),
        periodId: nonEmptyString(64),
        dayOfWeek: dayOfWeekSchema,
        lessonNumber: lessonNumberSchema,
      }),
    )
    .optional(),
});

export const schedulePatchSchema = z.object({
  name: nonEmptyString(120).optional(),
  status: scheduleStatusSchema.optional(),
});

export const entryMoveSchema = z.object({
  dayOfWeek: dayOfWeekSchema,
  lessonNumber: lessonNumberSchema,
});
