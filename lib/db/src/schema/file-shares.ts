import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { filesTable } from "./files";
import { usersTable } from "./users";

export const fileSharesTable = pgTable("file_shares", {
  id: serial("id").primaryKey(),
  fileId: integer("file_id").notNull().references(() => filesTable.id, { onDelete: "cascade" }),
  ownerId: integer("owner_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  shareToken: text("share_token").notNull().unique(),
  passwordHash: text("password_hash"),
  sharedWithUserId: integer("shared_with_user_id").references(() => usersTable.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  seenAt: timestamp("seen_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  commentsVisible: boolean("comments_visible").notNull().default(false),
});

export const insertFileShareSchema = createInsertSchema(fileSharesTable).omit({ id: true, createdAt: true });
export type InsertFileShare = z.infer<typeof insertFileShareSchema>;
export type FileShare = typeof fileSharesTable.$inferSelect;
