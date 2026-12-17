import { z } from 'zod'
import { demoIds, styles, subjects } from './catalog'

const id = z.string().regex(/^[a-z0-9-]{1,64}$/)
const label = z.string().trim().min(1).max(200)
const long = z.string().trim().max(10000)
const url = z.union([z.literal(''), z.string().url().max(500).startsWith('https://')])
const coordinate = z.number().int().min(0).max(100)
const size = z.number().positive().int().max(32000)
const photos = z
  .array(
    z.object({
      id: id.refine((key) => demoIds.includes(key) || z.string().uuid().safeParse(key).success),
      title: label,
      alt: z.string().trim().min(1).max(1000),
      story: long,
      collection: id,
      featured: z.boolean(),
      width: size,
      height: size,
      x: coordinate,
      y: coordinate,
      accent: z.string().regex(/^#[a-f0-9]{6}$/i),
      layers: z.array(z.object({x:coordinate,y:coordinate,title:z.string().max(200),note:long})).max(5).optional(),
      metadata: z.record(
        z.enum(['location', 'date', 'camera', 'lens', 'focal', 'aperture', 'speed', 'iso']),
        z.string().max(200),
      ),
    }),
  )
  .max(1000)
export const updateSchema = z.object({
  revision: z.number().int().nonnegative(),
  data: z
    .object({
      collections: z
        .array(
          z.object({
            id,
            name: label,
            title: label,
            introduction: long,
            style: z.enum(styles),
            published: z.boolean(),
          }),
        )
        .max(100),
      photos,
      journal: z
        .array(
          z.object({
            id,
            title: label,
            kind: label,
            prints: z.array(id).max(100),
            body: long.min(1),
            published: z.boolean(),
          }),
        )
        .max(150),
      artist: long,
      contact: z.object({
        email: z.union([z.string().email().max(254), z.literal('')]),
        instagram: url,
        other: url,
      }),
    })
    .refine(
      (c) =>
        [c.collections, c.photos, c.journal].every(
          (items) => new Set(items.map((i) => i.id)).size === items.length,
        ) &&
        c.photos.every((p) => c.collections.some((g) => g.id === p.collection)) &&
        c.journal.every((e) => (!e.published || e.prints.length > 0) && e.prints.every((k) => c.photos.some((p) => p.id === k))),
    ),
})
export const inquirySchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  subject: z.enum(subjects),
  message: z.string().trim().min(5).max(4000),
  company_url: z.literal('').optional(),
})
