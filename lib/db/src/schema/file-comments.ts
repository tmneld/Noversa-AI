import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { filesTable } from "./files";
import { usersTable } from "./users";

export const fileCommentsTable = pgTable("file_comments", {
  id: serial("id").primaryKey(),
  fileId: integer("file_id")
    .notNull()
    .references(() => filesTable.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  parentId: integer("parent_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertFileCommentSchema = createInsertSchema(fileCommentsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertFileComment = z.infer<typeof insertFileCommentSchema>;
export type FileComment = typeof fileCommentsTable.$inferSelect;
