import {
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const commandQueue = pgTable("command_queue", {
  id: serial("id").primaryKey(),
  command: text("command").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
  reply: text("reply"),
  source: text("source").notNull().default("voice"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
});

export type CommandQueueRow = typeof commandQueue.$inferSelect;

export const learnedFacts = pgTable("learned_facts", {
  id: serial("id").primaryKey(),
  fact: text("fact").notNull(),
  source: text("source").notNull().default("manual"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type LearnedFactRow = typeof learnedFacts.$inferSelect;

export const agentHeartbeats = pgTable("agent_heartbeats", {
  id: serial("id").primaryKey(),
  agentName: text("agent_name").notNull().default("default"),
  lastSeen: timestamp("last_seen", { withTimezone: true })
    .defaultNow()
    .notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
});

export type AgentHeartbeatRow = typeof agentHeartbeats.$inferSelect;
