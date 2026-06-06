import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const agentActions = pgTable("agent_actions", {
  id: serial("id").primaryKey(),
  intent: text("intent").notNull(),
  input: text("input").notNull(),
  result: text("result").notNull(),
  source: text("source").notNull().default("native"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AgentActionRow = typeof agentActions.$inferSelect;
