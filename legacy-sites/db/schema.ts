import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const plans=sqliteTable('plans',{owner:text('owner').primaryKey(),revision:integer('revision').notNull(),payload:text('payload').notNull()})
export const recruitment = sqliteTable('recruitment', {
  id: text('id').primaryKey(),
  payload: text('payload').notNull(),
  updated: text('updated').notNull(),
})
