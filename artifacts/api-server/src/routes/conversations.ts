import { Router, type IRouter } from "express";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db, conversations, messages, jarvisSettings } from "@workspace/db";
import {
  CreateConversationBody,
  GetConversationParams,
  GetConversationResponse,
  ListConversationsResponse,
  RenameConversationBody,
  RenameConversationParams,
  RenameConversationResponse,
  DeleteConversationParams,
  SendMessageBody,
  SendMessageParams,
  SendMessageResponse,
  ListSuggestionsResponse,
  GetStatsResponse,
  GetSettingsResponse,
  UpdateSettingsBody,
  UpdateSettingsResponse,
} from "@workspace/api-zod";
import {
  generateAssistantReply,
  generateConversationTitle,
  STARTER_SUGGESTIONS,
} from "../lib/jarvis";
import { getOrInitSettings } from "../lib/settings";

const router: IRouter = Router();

router.get("/conversations", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(conversations)
    .orderBy(desc(conversations.createdAt));
  res.json(ListConversationsResponse.parse(rows));
});

router.post("/conversations", async (req, res): Promise<void> => {
  const parsed = CreateConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [row] = await db
    .insert(conversations)
    .values({ title: parsed.data.title })
    .returning();
  res.status(201).json(row);
});

router.get("/conversations/:id", async (req, res): Promise<void> => {
  const params = GetConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [conv] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, params.data.id));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, params.data.id))
    .orderBy(asc(messages.createdAt));
  res.json(GetConversationResponse.parse({ ...conv, messages: msgs }));
});

router.patch("/conversations/:id", async (req, res): Promise<void> => {
  const params = RenameConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = RenameConversationBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [row] = await db
    .update(conversations)
    .set({ title: body.data.title })
    .where(eq(conversations.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  res.json(RenameConversationResponse.parse(row));
});

router.delete("/conversations/:id", async (req, res): Promise<void> => {
  const params = DeleteConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .delete(conversations)
    .where(eq(conversations.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  res.sendStatus(204);
});

router.post(
  "/conversations/:id/messages",
  async (req, res): Promise<void> => {
    const params = SendMessageParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const body = SendMessageBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }

    const conversationId = params.data.id;
    const [conv] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    if (!conv) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const [userMessage] = await db
      .insert(messages)
      .values({
        conversationId,
        role: "user",
        content: body.data.content,
      })
      .returning();

    const history = await db
      .select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));

    const settings = await getOrInitSettings();
    let assistantContent: string;
    try {
      assistantContent = await generateAssistantReply(history, settings);
    } catch (err) {
      req.log.error({ err }, "Failed to generate assistant reply");
      res
        .status(502)
        .json({ error: "Jarvis is momentarily unavailable. Please try again." });
      return;
    }

    const [assistantMessage] = await db
      .insert(messages)
      .values({
        conversationId,
        role: "assistant",
        content: assistantContent,
      })
      .returning();

    let updatedConv = conv;
    const isFirstExchange = history.length <= 1;
    const looksGeneric = /^new conversation$/i.test(conv.title.trim());
    if (isFirstExchange && looksGeneric) {
      try {
        const title = await generateConversationTitle(body.data.content);
        const [renamed] = await db
          .update(conversations)
          .set({ title })
          .where(eq(conversations.id, conversationId))
          .returning();
        if (renamed) updatedConv = renamed;
      } catch (err) {
        req.log.warn({ err }, "Title generation failed; keeping original");
      }
    }

    res.json(
      SendMessageResponse.parse({
        userMessage,
        assistantMessage,
        conversation: updatedConv,
      }),
    );
  },
);

router.get("/suggestions", async (_req, res): Promise<void> => {
  res.json(ListSuggestionsResponse.parse(STARTER_SUGGESTIONS));
});

router.get("/settings", async (_req, res): Promise<void> => {
  const settings = await getOrInitSettings();
  res.json(GetSettingsResponse.parse(settings));
});

router.put("/settings", async (req, res): Promise<void> => {
  const body = UpdateSettingsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  await getOrInitSettings();
  const [row] = await db
    .update(jarvisSettings)
    .set({
      userName: body.data.userName.trim() || "Sir",
      assistantName: body.data.assistantName.trim() || "Jarvis",
      formality: body.data.formality,
      verbosity: body.data.verbosity,
      personalityTraits: body.data.personalityTraits
        .map((t) => t.trim())
        .filter(Boolean),
      customInstructions: body.data.customInstructions,
      contextNotes: body.data.contextNotes,
      useCodeBlocks: body.data.useCodeBlocks,
      updatedAt: new Date(),
    })
    .where(eq(jarvisSettings.id, 1))
    .returning();
  res.json(UpdateSettingsResponse.parse(row));
});

router.get("/stats", async (_req, res): Promise<void> => {
  const [convAgg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      first: sql<string | null>`min(${conversations.createdAt})`,
    })
    .from(conversations);

  const [msgAgg] = await db
    .select({
      total: sql<number>`count(*)::int`,
      userCount: sql<number>`count(*) filter (where ${messages.role} = 'user')::int`,
      assistantCount: sql<number>`count(*) filter (where ${messages.role} = 'assistant')::int`,
      last: sql<string | null>`max(${messages.createdAt})`,
    })
    .from(messages);

  res.json(
    GetStatsResponse.parse({
      conversationCount: convAgg?.count ?? 0,
      messageCount: msgAgg?.total ?? 0,
      userMessageCount: msgAgg?.userCount ?? 0,
      assistantMessageCount: msgAgg?.assistantCount ?? 0,
      firstConversationAt: convAgg?.first ?? null,
      lastMessageAt: msgAgg?.last ?? null,
    }),
  );
});

export default router;
