import { pgTable, text, serial, timestamp, integer, uuid } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const latexDocumentsTable = pgTable("latex_documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("Untitled Document"),
  content: text("content").notNull().default(""),
  yjsState: text("yjs_state"),
  shareToken: uuid("share_token").notNull().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type LatexDocument = typeof latexDocumentsTable.$inferSelect;
export type InsertLatexDocument = typeof latexDocumentsTable.$inferInsert;
