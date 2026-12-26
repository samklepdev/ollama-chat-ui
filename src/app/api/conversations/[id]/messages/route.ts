import { NextRequest, NextResponse } from "next/server";
import {
  addMessage,
  getConversation,
  listMessages,
  touchConversation,
} from "@/lib/conversations";
import { getDb } from "@/lib/db";
import { chatStream, parseSseLine } from "@/lib/llm";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (!content) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  const db = getDb();
  const conversation = getConversation(db, id);
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  addMessage(db, id, "user", content);
  const history = listMessages(db, id);

  let llmResponse: Response;
  try {
    llmResponse = await chatStream(
      conversation.model,
      history.map(({ role, content: messageContent }) => ({ role, content: messageContent }))
    );
  } catch (error) {
    return NextResponse.json(
      { error: `Could not reach the model server: ${(error as Error).message}` },
      { status: 502 }
    );
  }

  if (!llmResponse.ok || !llmResponse.body) {
    const detail = await llmResponse.text().catch(() => "");
    return NextResponse.json(
      { error: `Model server error (${llmResponse.status}): ${detail}` },
      { status: 502 }
    );
  }

  const reader = llmResponse.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let assistantContent = "";

  // The server sends OpenAI-style events; the browser gets one JSON object per line.
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = done ? "" : (lines.pop() ?? "");
        const text = lines.map(parseSseLine).join("");
        if (text) {
          assistantContent += text;
          controller.enqueue(encoder.encode(`${JSON.stringify({ message: { content: text } })}\n`));
        }
        if (done) {
          addMessage(db, id, "assistant", assistantContent);
          touchConversation(db, id);
          controller.close();
          return;
        }
        if (text) return;
      }
    },
    cancel() {
      reader.cancel();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "application/x-ndjson" },
  });
}
