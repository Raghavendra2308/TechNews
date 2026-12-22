import { z } from "zod";

export const officeEventIdSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Event id must be a positive integer")
  .transform(Number)
  .refine(Number.isSafeInteger, "Event id must be a safe integer");

const officeEventFieldsSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(10_000),
    eventDate: z
      .string()
      .datetime({ offset: true })
      .transform((value) => new Date(value)),
  })
  .strict();

export const createOfficeEventSchema = officeEventFieldsSchema;
export const updateOfficeEventSchema = officeEventFieldsSchema;

export type OfficeEventInput = z.infer<typeof officeEventFieldsSchema>;
