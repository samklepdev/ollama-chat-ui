import type { LlmModel, Role } from "./types";

// Any OpenAI-compatible server: llama.cpp, LM Studio, Ollama's /v1, ...
const DEFAULT_BASE_URL = "http://localhost:8085/v1";

export function getLlmBaseUrl(): string {
  return (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

/** llama.cpp names a model by its file path: `D:\\models\\Qwen4-Q4_K_M-00001-of-00003.gguf` → `Qwen4-Q4_K_M`. */
export function friendlyModelName(id: string): string {
  if (!id.endsWith(".gguf")) return id;
  return id
    .split(/[\\/]/)
    .pop()!
    .replace(/(-\d{5}-of-\d{5})?\.gguf$/, "");
}

export async function listModels(baseUrl: string = getLlmBaseUrl()): Promise<LlmModel[]> {
  const response = await fetch(`${baseUrl}/models`);
  if (!response.ok) {
    throw new Error(`the model server returned ${response.status}`);
  }
  const data = (await response.json()) as { data?: { id: string }[] };
  const models = Array.isArray(data.data) ? data.data : [];
  return models.map((m) => ({ id: m.id, name: friendlyModelName(m.id) }));
}

export interface ChatMessage {
  role: Role;
  content: string;
}

export async function chatStream(
  model: string,
  messages: ChatMessage[],
  baseUrl: string = getLlmBaseUrl()
): Promise<Response> {
  return fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      // The UI does not show reasoning, so a thinking model would look stuck.
      chat_template_kwargs: { enable_thinking: false },
    }),
  });
}

/** The text in one line of the server's event stream; "" for anything else (blank, [DONE], role-only). */
export function parseSseLine(line: string): string {
  const data = /^data:\s*(.*)$/.exec(line.trim())?.[1];
  if (!data || data === "[DONE]") return "";
  try {
    const json = JSON.parse(data) as { choices?: { delta?: { content?: string | null } }[] };
    return json.choices?.[0]?.delta?.content ?? "";
  } catch {
    return "";
  }
}
