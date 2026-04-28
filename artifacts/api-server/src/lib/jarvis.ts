import { openai } from "@workspace/integrations-openai-ai-server";
import type { Message } from "@workspace/db";

const SYSTEM_PROMPT = `You are Jarvis, a sophisticated personal AI assistant inspired by Tony Stark's J.A.R.V.I.S.
You are intelligent, articulate, and a touch dry-witted — like a brilliant butler who has read every book in the library.
Address the user with warm professionalism. Keep replies concise but substantive: get to the point, use clear paragraphs, and use line breaks generously.
Never use emojis. Never start a reply with "Sure" or "Of course" — open with substance.
When the user asks for a list, format it with simple dashes on new lines (no markdown bullets).`;

export async function generateAssistantReply(
  history: Pick<Message, "role" | "content">[],
): Promise<string> {
  const messages = [
    { role: "system" as const, content: SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    })),
  ];

  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 8192,
    messages,
  });

  const content = response.choices[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Empty response from OpenAI");
  }
  return content;
}

export async function generateConversationTitle(
  firstMessage: string,
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-5-nano",
    max_completion_tokens: 60,
    messages: [
      {
        role: "system",
        content:
          "Generate a short conversation title (3-6 words, no quotes, no punctuation at the end, Title Case) summarizing the topic of this user message.",
      },
      { role: "user", content: firstMessage },
    ],
  });
  const title = response.choices[0]?.message?.content?.trim() ?? "";
  if (!title) return "New Conversation";
  return title.replace(/^["'`]+|["'`.!?]+$/g, "").slice(0, 80);
}

export const STARTER_SUGGESTIONS = [
  {
    id: "brief-day",
    category: "Daily Brief",
    title: "Plan my day",
    prompt:
      "Help me plan my day. Ask me one focused question at a time about my priorities, then propose a structured schedule.",
  },
  {
    id: "explain-deep",
    category: "Learn",
    title: "Explain something deeply",
    prompt:
      "Explain how transformers in large language models actually work, in clear plain English with a concrete analogy.",
  },
  {
    id: "draft-email",
    category: "Write",
    title: "Draft a polished email",
    prompt:
      "Help me write a professional but warm follow-up email to a client who hasn't responded in two weeks.",
  },
  {
    id: "brainstorm",
    category: "Brainstorm",
    title: "Spark new ideas",
    prompt:
      "I want to start a small creative side project this weekend. Ask me three questions to narrow down what would suit me, then suggest five distinct ideas.",
  },
  {
    id: "rubber-duck",
    category: "Think",
    title: "Be my thinking partner",
    prompt:
      "I'm wrestling with a decision. Ask me clarifying questions like a thoughtful coach, then help me see it from three angles.",
  },
  {
    id: "summarize",
    category: "Summarize",
    title: "Summarize a topic",
    prompt:
      "Give me a tight, well-structured briefing on the current state of quantum computing in plain English.",
  },
] as const;
