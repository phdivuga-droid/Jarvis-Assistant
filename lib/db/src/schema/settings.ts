import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const jarvisSettings = pgTable("jarvis_settings", {
  id: serial("id").primaryKey(),
  userName: text("user_name").notNull().default("Sir"),
  assistantName: text("assistant_name").notNull().default("Jarvis"),
  formality: text("formality").notNull().default("balanced"),
  verbosity: text("verbosity").notNull().default("balanced"),
  personalityTraits: jsonb("personality_traits")
    .$type<string[]>()
    .notNull()
    .default([
      "calm under pressure",
      "dry, understated wit",
      "loyal and protective",
      "sharply intelligent",
    ]),
  customInstructions: text("custom_instructions").notNull().default(""),
  contextNotes: text("context_notes").notNull().default(""),
  useCodeBlocks: boolean("use_code_blocks").notNull().default(true),
  businessMemory: text("business_memory").notNull().default(""),
  autonomyEnabled: boolean("autonomy_enabled").notNull().default(false),
  autonomyIntervalHours: integer("autonomy_interval_hours")
    .notNull()
    .default(24),
  autonomyWebhook: text("autonomy_webhook").notNull().default(""),
  autonomyLastRunAt: timestamp("autonomy_last_run_at", {
    withTimezone: true,
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type JarvisSettingsRow = typeof jarvisSettings.$inferSelect;
