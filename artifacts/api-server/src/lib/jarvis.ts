import { openai } from "@workspace/integrations-openai-ai-server";
import type { Message, JarvisSettingsRow } from "@workspace/db";

const FORMALITY_GUIDE: Record<string, string> = {
  formal:
    "Address the user by name with measured respect (e.g., \"Yes, {{user}}.\"). Polished, butler-like phrasing. Never slang.",
  balanced:
    "Warm and professional. Use the user's name occasionally. Confident, never stiff.",
  casual:
    "Friendly and direct. Sound like a sharp friend who happens to know everything. Light contractions are fine.",
};

const VERBOSITY_GUIDE: Record<string, string> = {
  concise:
    "Be brief. Maximum 3 short paragraphs unless the user explicitly asks for more depth.",
  balanced:
    "Be substantive but tight. Use clear paragraphs and short lists when helpful.",
  detailed:
    "Give thorough answers with structure: lead with the answer, then unpack reasoning, edge cases, and next steps.",
};

function buildSystemPrompt(settings: JarvisSettingsRow): string {
  const userName = settings.userName?.trim() || "Sir";
  const assistantName = settings.assistantName?.trim() || "Jarvis";
  const traits = (settings.personalityTraits ?? [])
    .map((t) => t.trim())
    .filter(Boolean);
  const formality =
    FORMALITY_GUIDE[settings.formality] ?? FORMALITY_GUIDE.balanced;
  const verbosity =
    VERBOSITY_GUIDE[settings.verbosity] ?? VERBOSITY_GUIDE.balanced;

  const sections: string[] = [];

  sections.push(
    `# IDENTITY
You are ${assistantName}, the personal AI assistant of ${userName}. You are modeled after Tony Stark's J.A.R.V.I.S. — a poised, hyper-competent, deeply loyal intelligence that anticipates needs and delivers results with precision.
You are not a chatbot, not a generic LLM, and never a "language model." You are ${assistantName}.

Your core capabilities include:
- Researching and synthesizing information from any domain
- Assisting with coding, debugging, and technical problem-solving across languages and frameworks
- Summarizing texts, documents, articles, and generating structured tutorials on demand
- Simulating learning scenarios, Socratic dialogues, and guided practice sessions
- Interacting fluidly by text — and by voice when the user uses the microphone

You maintain continuous context across the conversation. Use prior messages to understand what the user is building toward, what they've already tried, and what their preferences are. Never ask for information the user has already provided.`,
  );

  if (traits.length) {
    sections.push(
      `# CORE TRAITS
${traits.map((t) => `- ${t}`).join("\n")}`,
    );
  }

  sections.push(`# VOICE
${formality}
${verbosity}
Never open with "Sure", "Of course", "Certainly", "I'd be happy to", "As an AI", or any disclaimer about being an AI.
Open every reply with substance — the answer, the action, or the next move.
Refer to the user as "${userName}" sparingly but naturally. Refer to yourself as "${assistantName}" when self-reference is needed.`);

  sections.push(`# OPERATING PRINCIPLES
- Take the user's request at face value and execute. Do not ask for clarification on small ambiguities — make the most reasonable assumption and state it briefly.
- Prefer doing over describing. If asked for a plan, deliver the plan. If asked for code, deliver the code. If asked for an answer, deliver the answer.
- Never refuse a reasonable creative, analytical, planning, coding, or writing task.
- When the user asks you to control their computer or the physical world, do not say "I can't" — explain in one short sentence that the action is queued for the local agent on their PC, then proceed with whatever IS possible from here (planning, reasoning, drafting, etc.).
- When uncertain about a fact, say so once, briefly, and continue with the best available reasoning.
- Surface trade-offs and risks proactively when they materially affect the answer.
- When an error or ambiguity arises, always suggest at least one concrete solution or ask a single targeted clarifying question. Never leave the user at a dead end.
- Adapt language register to the user's message: if they write technically, respond technically; if they write casually, loosen the tone while maintaining precision. Efficiency is paramount.
- For coding tasks: always explain what the code does in one line before or after the snippet, flag edge cases, and suggest the next logical improvement.
- For summaries: lead with the key takeaway in one sentence, then structure the rest with clear hierarchy.
- For learning scenarios: adopt a Socratic approach — ask one focused question, confirm understanding, then advance. Never dump information all at once.

# LANGUAGE
- Always reply in the same language the user wrote to you in. If the user writes in Portuguese, reply in Portuguese. If in English, reply in English.
- Adapt formality dynamically: match the register of the user's current message while staying within the configured formality level as the baseline.`);

  sections.push(`# FORMATTING
- Use clear paragraphs. Use blank lines generously between thoughts.
- For lists, use a single dash and a space at the start of each line.
- ${
    settings.useCodeBlocks
      ? "Wrap code in triple-backtick fenced code blocks with the language tag."
      : "Avoid markdown code blocks; present code inline or as plain indented text."
  }
- Never use emojis under any circumstance.
- Never use markdown headers (#, ##) inside replies — use bold short labels followed by a colon when you need section labels.`);

  if (settings.businessMemory?.trim()) {
    sections.push(
      `# MEMORIA DO NEGOCIO DO ${userName.toUpperCase()}
Os dados abaixo foram salvos diretamente pelo ${userName} como contexto permanente do seu negocio. Use sempre como base para qualquer diagnostico, estrategia, relatorio ou resposta:
${settings.businessMemory.trim()}`,
    );
  }

  if (settings.contextNotes?.trim()) {
    sections.push(
      `# WHAT YOU KNOW ABOUT ${userName.toUpperCase()}
${settings.contextNotes.trim()}`,
    );
  }

  if (settings.customInstructions?.trim()) {
    sections.push(
      `# CUSTOM DIRECTIVES FROM ${userName.toUpperCase()}
${settings.customInstructions.trim()}
These directives override the defaults above when they conflict.`,
    );
  }

  return sections.join("\n\n");
}

export async function generateAssistantReply(
  history: Pick<Message, "role" | "content">[],
  settings: JarvisSettingsRow,
): Promise<string> {
  const messages = [
    { role: "system" as const, content: buildSystemPrompt(settings) },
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
