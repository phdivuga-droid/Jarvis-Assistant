import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";

export const agendaEvents = pgTable("agenda_events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  type: text("type").notNull().default("meeting"),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("#00f3ff"),
  isAiSuggestion: integer("is_ai_suggestion").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AgendaEventRow = typeof agendaEvents.$inferSelect;
