/**
 * Behavioural tests for the Telegram Bot API SDK and its MCP tool surface.
 *
 * Every test drives a mock `fetch` implementation so no network access is
 * required, and asserts on both the outgoing HTTP request and the parsed result.
 */
import { describe, expect, test } from "bun:test";
import { TelegramApiError, TelegramClient, buildUrl, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  responder: (req: CapturedRequest) => { status?: number; json?: unknown; text?: string; retryAfter?: string },
  captured: CapturedRequest[] = []
): typeof globalThis.fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req: CapturedRequest = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    };
    captured.push(req);
    const res = responder(req);
    const status = res.status ?? 200;
    const payload = res.text ?? JSON.stringify(res.json ?? { ok: true, result: true });
    const headers = new Headers({ "Content-Type": "application/json" });
    if (res.retryAfter) {
      headers.set("Retry-After", res.retryAfter);
    }
    return new Response(payload, { status, headers });
  }) as typeof globalThis.fetch;
}

function makeClient(
  responder: Parameters<typeof mockFetch>[0],
  captured: CapturedRequest[] = [],
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): TelegramClient {
  return new TelegramClient({
    token: TOKEN,
    fetch: mockFetch(responder, captured),
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("url building", () => {
  test("embeds the bot token and method path in the request url", () => {
    expect(buildUrl("https://api.telegram.org", TOKEN, "/getMe")).toBe(
      `https://api.telegram.org/bot${TOKEN}/getMe`
    );
  });

  test("rejects unsafe tokens and path traversal attempts", () => {
    expect(() => buildUrl("https://api.telegram.org", "", "/getMe")).toThrow(/must not be empty/);
    expect(() => buildUrl("https://api.telegram.org", "../evil", "/getMe")).toThrow(/unsafe characters/);
    expect(() => buildUrl("https://api.telegram.org", TOKEN, "/../../etc/passwd")).toThrow(/Unsafe Bot API path/);
    expect(() => buildUrl("ftp://api.telegram.org", TOKEN, "/getMe")).toThrow(/Unsupported protocol/);
  });

  test("declares every endpoint in the SDK manifest with a method and path", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(new Set(SDK_ENDPOINTS.map((e) => e.path)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("client transport", () => {
  test("unwraps the ok/result envelope of getMe", async () => {
    const captured: CapturedRequest[] = [];
    const client = makeClient(
      () => ({ json: { ok: true, result: { id: 42, is_bot: true, first_name: "Orchid" } } }),
      captured
    );
    const me = await client.getMe();
    expect(me.id).toBe(42);
    expect(me.first_name).toBe("Orchid");
    expect(captured[0]?.url).toBe(`https://api.telegram.org/bot${TOKEN}/getMe`);
    expect(captured[0]?.method).toBe("POST");
  });

  test("serializes parameters as a JSON body", async () => {
    const captured: CapturedRequest[] = [];
    const client = makeClient(
      () => ({ json: { ok: true, result: { message_id: 7, date: 1, chat: { id: 1, type: "private" }, text: "hi" } } }),
      captured
    );
    const message = await client.sendMessage({ chat_id: 123, text: "hi", parse_mode: "HTML" });
    expect(message.message_id).toBe(7);
    expect(captured[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({ chat_id: 123, text: "hi", parse_mode: "HTML" });
  });

  test("switches to multipart/form-data when a binary file is supplied", async () => {
    const captured: CapturedRequest[] = [];
    const client = makeClient(
      () => ({ json: { ok: true, result: { message_id: 9, date: 1, chat: { id: 1, type: "private" } } } }),
      captured
    );
    const photo = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });
    await client.sendPhoto({ chat_id: "@channel", photo, caption: "png" });
    expect(captured[0]?.headers.get("Content-Type")).toBeNull();
    expect(captured[0]?.body).toBe("");
  });

  test("throws TelegramApiError with the API description on failure", async () => {
    const client = makeClient(() => ({
      status: 400,
      json: { ok: false, error_code: 400, description: "Bad Request: chat not found" },
    }));
    const promise = client.getChat({ chat_id: 999 });
    await expect(promise).rejects.toBeInstanceOf(TelegramApiError);
    await expect(client.getChat({ chat_id: 999 })).rejects.toThrow(/chat not found/);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    let calls = 0;
    const client = makeClient(
      () => {
        calls += 1;
        if (calls === 1) {
          return { status: 429, retryAfter: "0", json: { ok: false, error_code: 429, description: "Too Many Requests" } };
        }
        return { json: { ok: true, result: [] } };
      },
      [],
      { maxRetries: 1, baseDelayMs: 1 }
    );
    await expect(client.getUpdates({ limit: 1 })).resolves.toEqual([]);
    expect(calls).toBe(2);
  });

  test("does not retry a 400 response", async () => {
    let calls = 0;
    const client = makeClient(
      () => {
        calls += 1;
        return { status: 400, json: { ok: false, error_code: 400, description: "Bad Request" } };
      },
      [],
      { maxRetries: 3 }
    );
    await expect(client.getMe()).rejects.toThrow(/Bad Request/);
    expect(calls).toBe(1);
  });

  test("requires a token before dispatching", async () => {
    const client = new TelegramClient({ fetch: mockFetch(() => ({ json: { ok: true, result: true } })) });
    await expect(client.getMe()).rejects.toThrow(/bot token is required/);
  });

  test("rejects CRLF header injection", async () => {
    const client = new TelegramClient({
      token: TOKEN,
      headers: { "X-Evil": "a\r\nInjected: 1" },
      fetch: mockFetch(() => ({ json: { ok: true, result: true } })),
    });
    await expect(client.getMe()).rejects.toThrow(/CR or LF/);
  });

  test("aborts requests that exceed the timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof globalThis.fetch;
    const client = new TelegramClient({ token: TOKEN, fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getMe()).rejects.toThrow(/aborted/);
  });
});

describe("mcp tools", () => {
  test("exposes one tool per SDK endpoint with a schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkPaths = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("POST");
      expect(sdkPaths.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(MCP_TOOLS_BY_NAME.get("send_message")?.path).toBe("/sendMessage");
  });

  test("validates arguments strictly and rejects unknown keys", () => {
    const tool = MCP_TOOLS_BY_NAME.get("send_message");
    expect(tool?.inputSchema.safeParse({ chat_id: 1, text: "hi" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ chat_id: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ chat_id: 1, text: "hi", bogus: true }).success).toBe(false);
  });

  test("dispatches a tool handler through the SDK client", async () => {
    const captured: CapturedRequest[] = [];
    const client = makeClient(
      () => ({ json: { ok: true, result: { message_id: 11, date: 2, chat: { id: 5, type: "group" }, text: "yo" } } }),
      captured
    );
    const result = await callMcpTool("send_message", { chat_id: 5, text: "yo" }, client);
    expect(result).toMatchObject({ message_id: 11 });
    expect(captured[0]?.url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({ chat_id: 5, text: "yo" });
  });

  test("throws for unknown tools and invalid payloads", async () => {
    const client = makeClient(() => ({ json: { ok: true, result: true } }));
    await expect(callMcpTool("nope", {}, client)).rejects.toThrow(/Unknown MCP tool/);
    await expect(callMcpTool("send_message", { chat_id: 1 }, client)).rejects.toThrow();
  });
});
