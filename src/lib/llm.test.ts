import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatStream, friendlyModelName, getLlmBaseUrl, listModels, parseSseLine } from "./llm";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("parseSseLine", () => {
  it("returns the text of a content event", () => {
    expect(parseSseLine('data: {"choices":[{"delta":{"content":"Hi"}}]}')).toBe("Hi");
  });

  it("returns nothing for other lines", () => {
    for (const line of [
      "",
      ": keep-alive",
      "data: [DONE]",
      "data: {not json",
      'data: {"choices":[{"delta":{"role":"assistant","content":null}}]}',
      'data: {"choices":[]}',
    ]) {
      expect(parseSseLine(line)).toBe("");
    }
  });
});

describe("friendlyModelName", () => {
  it("shortens a GGUF path and leaves other names alone", () => {
    expect(friendlyModelName("D:\\models\\q\\Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf")).toBe(
      "Qwen4-35B-A3B-Q4_K_M"
    );
    expect(friendlyModelName("/models/small.gguf")).toBe("small");
    expect(friendlyModelName("qwen/qwen4-35b")).toBe("qwen/qwen4-35b");
  });
});

describe("getLlmBaseUrl", () => {
  it("defaults to a local server and uses LLM_BASE_URL when set", () => {
    vi.stubEnv("LLM_BASE_URL", "");
    expect(getLlmBaseUrl()).toBe("http://localhost:8085/v1");
    vi.stubEnv("LLM_BASE_URL", "http://example.com:1234/v1/");
    expect(getLlmBaseUrl()).toBe("http://example.com:1234/v1");
  });
});

describe("listModels", () => {
  it("returns the model list from /models", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ data: [{ id: "a.gguf" }, { id: "b" }] }));

    expect(await listModels("http://x/v1")).toEqual([
      { id: "a.gguf", name: "a" },
      { id: "b", name: "b" },
    ]);
    expect(fetch).toHaveBeenCalledWith("http://x/v1/models");
  });

  it("throws on an error status", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 500 }));
    await expect(listModels("http://x/v1")).rejects.toThrow("500");
  });
});

describe("chatStream", () => {
  it("POSTs a streaming chat request", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(""));
    await chatStream("m", [{ role: "user", content: "hi" }], "http://x/v1");

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("http://x/v1/chat/completions");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: "m",
      messages: [{ role: "user", content: "hi" }],
      stream: true,
    });
  });
});
