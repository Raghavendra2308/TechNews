import { z } from 'zod'

export const adminEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address')

export const adminPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(128)

export const adminLoginSchema = z.object({
  email: adminEmailSchema,
  password: z.string().min(1, 'Enter the admin password'),
})

export type AdminLoginInput = z.infer<typeof adminLoginSchema>
