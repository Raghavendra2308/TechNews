import { z } from "zod";

export const officeEventIdSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Event id must be a positive integer")
  .transform(Number)
  .refine(Number.isSafeInteger, "Event id must be a safe integer");

const officeEventFieldsSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((value) => value || "Untitled event"),
    description: z
      .string()
      .trim()
      .max(10_000)
      .optional()
      .transform((value) => value ?? ""),
    eventDate: z
      .string()
      .datetime({ offset: true })
      .or(z.literal(""))
      .optional()
      .transform((value) => (value ? new Date(value) : null)),
  })
  .strict();

export const createOfficeEventSchema = officeEventFieldsSchema;
export const updateOfficeEventSchema = officeEventFieldsSchema;

export type OfficeEventInput = z.infer<typeof officeEventFieldsSchema>;
