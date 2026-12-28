import { z } from 'zod'
import { isHttpUrl } from '../../../shared/utils/url'

export const externalArticleSchema = z.object({
  title: z.string().trim().min(1).max(500),
  description: z.string().trim().max(4_000).nullable(),
  url: z.string().trim().min(1).refine((value) => isHttpUrl(value), {
    message: 'Article URL must be an absolute http(s) URL',
  }),
  image: z
    .string()
    .trim()
    .refine((value) => value === '' || isHttpUrl(value), {
      message: 'Article images must be absolute http(s) URLs',
    })
    .transform((value) => (value === '' ? null : value))
    .nullable(),
  publishedAt: z.string().trim().min(1),
  sourceName: z.string().trim().min(1),
})

export type ExternalArticle = z.infer<typeof externalArticleSchema>
