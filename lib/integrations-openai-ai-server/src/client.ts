import OpenAI from "openai";

// No Replit, a integração OpenAI fornece BASE_URL + API_KEY. Fora dele
// (Railway, Render ou máquina local), aceitamos também OPENAI_API_KEY com a
// API oficial. Sem nenhuma chave o servidor ainda sobe, porque voz Fish,
// autenticação e painel não dependem do modelo de texto; as rotas de chat
// respondem com erro de autenticação até a chave ser configurada.
const directApiKey = process.env.OPENAI_API_KEY?.trim();
const baseURL =
  process.env.AI_INTEGRATIONS_OPENAI_BASE_URL?.trim() ||
  process.env.OPENAI_API_BASE?.trim() ||
  (directApiKey ? "https://api.openai.com/v1" : undefined);
const apiKey =
  process.env.AI_INTEGRATIONS_OPENAI_API_KEY?.trim() || directApiKey;

if (!baseURL || !apiKey) {
  console.warn(
    "[openai] Nenhuma credencial configurada. Defina OPENAI_API_KEY ou AI_INTEGRATIONS_OPENAI_API_KEY e AI_INTEGRATIONS_OPENAI_BASE_URL para habilitar o chat.",
  );
}

export const openai = new OpenAI({
  apiKey: apiKey ?? "not-configured",
  baseURL: baseURL ?? "https://api.openai.com/v1",
});
