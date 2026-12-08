CREATE TABLE "conversations" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"conversation_id" integer NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jarvis_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_name" text DEFAULT 'Sir' NOT NULL,
	"assistant_name" text DEFAULT 'Jarvis' NOT NULL,
	"formality" text DEFAULT 'balanced' NOT NULL,
	"verbosity" text DEFAULT 'balanced' NOT NULL,
	"personality_traits" jsonb DEFAULT '["calm under pressure","dry, understated wit","loyal and protective","sharply intelligent"]'::jsonb NOT NULL,
	"custom_instructions" text DEFAULT '' NOT NULL,
	"context_notes" text DEFAULT '' NOT NULL,
	"use_code_blocks" boolean DEFAULT true NOT NULL,
	"business_memory" text DEFAULT '' NOT NULL,
	"autonomy_enabled" boolean DEFAULT false NOT NULL,
	"autonomy_interval_hours" integer DEFAULT 24 NOT NULL,
	"autonomy_webhook" text DEFAULT '' NOT NULL,
	"autonomy_last_run_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_heartbeats" (
	"id" serial PRIMARY KEY NOT NULL,
	"agent_name" text DEFAULT 'default' NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb
);
--> statement-breakpoint
CREATE TABLE "command_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"command" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb,
	"reply" text,
	"source" text DEFAULT 'voice' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"dispatched_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "learned_facts" (
	"id" serial PRIMARY KEY NOT NULL,
	"fact" text NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agenda_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"date" text NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"type" text DEFAULT 'meeting' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"color" text DEFAULT '#00f3ff' NOT NULL,
	"is_ai_suggestion" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_actions" (
	"id" serial PRIMARY KEY NOT NULL,
	"intent" text NOT NULL,
	"input" text NOT NULL,
	"result" text NOT NULL,
	"source" text DEFAULT 'native' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;