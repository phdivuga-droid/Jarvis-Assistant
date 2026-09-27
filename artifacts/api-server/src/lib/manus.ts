import { safeExternalFetch } from "./security";

const MANUS_API_BASE = "https://api.manus.ai/v2";

export type ManusTaskResult = {
  ok: boolean;
  request_id?: string;
  task_id?: string;
  task_url?: string;
  status?: string;
  error?: { code?: string; message?: string };
};

export function isManusConfigured(): boolean {
  return Boolean(process.env.MANUS_API_KEY?.trim());
}

export async function createManusTask(
  prompt: string,
  useBrowserOperator: boolean,
): Promise<ManusTaskResult> {
  const apiKey = process.env.MANUS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("MANUS_API_KEY is not configured");
  }

  const content = useBrowserOperator
    ? `${prompt}\n\nUse o conector Manus My Browser / Browser Operator quando estiver disponível. Antes de acessar sessões autenticadas ou executar qualquer ação com efeito externo, aguarde a autorização explícita do usuário no Manus. Não invente conclusão: informe o que foi feito e o que ficou pendente.`
    : prompt;

  const connectors = process.env.MANUS_BROWSER_CONNECTOR_ID?.trim();
  const response = await safeExternalFetch(`${MANUS_API_BASE}/task.create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-manus-api-key": apiKey,
    },
    body: JSON.stringify({
      message: {
        content,
        ...(useBrowserOperator && connectors ? { connectors: [connectors] } : {}),
      },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const data = (await response.json().catch(() => ({}))) as ManusTaskResult;
  if (!response.ok || data.ok === false) {
    const error = data.error?.message || "Manus recusou a tarefa";
    throw new Error(error);
  }
  return data;
}