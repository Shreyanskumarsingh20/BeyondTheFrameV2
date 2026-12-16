import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const exhibitions = sqliteTable('exhibitions', {
  id: integer('id').primaryKey(),
  revision: integer('revision').notNull(),
  content: text('content').notNull(),
})

export const inquiries = sqliteTable('inquiries', {
  id: text('id').primaryKey(),
  received: integer('received').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
})
