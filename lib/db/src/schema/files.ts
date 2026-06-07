import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { teamsTable } from "./teams";

export const filesTable = pgTable("files", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  teamId: integer("team_id").references(() => teamsTable.id, { onDelete: "set null" }),
  originalName: text("original_name").notNull(),
  displayName: text("display_name"),
  tags: text("tags").array().notNull().default([]),
  storedName: text("stored_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  filePath: text("file_path").notNull(),
  folderId: integer("folder_id"),
  extractedText: text("extracted_text"),
  indexingStatus: text("indexing_status").default("pending"),
  parentFileId: integer("parent_file_id"),
  versionLabel: text("version_label"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertFileSchema = createInsertSchema(filesTable).omit({ id: true, createdAt: true });
export type InsertFile = z.infer<typeof insertFileSchema>;
export type File = typeof filesTable.$inferSelect;
