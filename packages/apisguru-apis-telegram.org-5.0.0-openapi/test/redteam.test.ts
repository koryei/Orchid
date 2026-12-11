/**
 * Hostile red-team exploit regression suite.
 *
 * Covers SSRF / origin override, path traversal in path parameters, prototype
 * pollution, CRLF header injection, ReDoS / oversized & deeply nested payloads
 * in the Zod MCP schemas, and bot-token leakage plus concurrent refresh races.
 */
import { describe, expect, test } from "bun:test";
import { TelegramClient, buildUrl, safeJsonStringify } from "../src/client";
import {
  MAX_PAYLOAD_DEPTH,
  MAX_PAYLOAD_NODES,
  MCP_TOOLS_BY_NAME,
  assertPayloadBudget,
  callMcpTool,
} from "../src/mcp";

const TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

interface Captured {
  url: string;
  headers: Headers;
  body: string;
}

function capturingFetch(
  captured: Captured[],
  reply: { status?: number; json?: unknown } = { json: { ok: true, result: true } }
): typeof globalThis.fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return new Response(JSON.stringify(reply.json ?? { ok: true, result: true }), {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof globalThis.fetch;
}

/** A fetch implementation that always fails at the transport layer. */
function throwingFetch(message: string): typeof globalThis.fetch {
  const impl = async (): Promise<Response> => {
    throw new Error(message);
  };
  return Object.assign(impl, { preconnect: () => undefined }) as typeof globalThis.fetch;
}

function client(fetchImpl: typeof globalThis.fetch, headers: Record<string, string> = {}): TelegramClient {
  return new TelegramClient({ token: TOKEN, fetch: fetchImpl, headers, maxRetries: 0 });
}

/** Nests `depth` objects around `leaf`. */
function nest(depth: number, leaf: unknown): unknown {
  let out = leaf;
  for (let i = 0; i < depth; i++) {
    out = { nested: out };
  }
  return out;
}

/** Captures the message of the rejection produced by `run`. */
async function captureMessage(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return "";
}

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative and userinfo origin overrides", () => {
    expect(() => buildUrl("https://api.telegram.org", TOKEN, "//evil.example/getMe")).toThrow(/Unsafe Bot API path/);
    expect(() => buildUrl("https://user:pass@api.telegram.org", TOKEN, "/getMe")).toThrow(/embedded credentials/);
    expect(() => buildUrl("https://api.telegram.org@evil.example", TOKEN, "/getMe")).toThrow(/embedded credentials/);
    expect(() => buildUrl("file:///etc/passwd", TOKEN, "/getMe")).toThrow(/Unsupported protocol/);
    expect(() => buildUrl("http://0.0.0.0", TOKEN, "/getMe")).toThrow(/wildcard host/);
  });

  test("keeps the request pinned to the configured origin", async () => {
    const captured: Captured[] = [];
    const sdk = client(capturingFetch(captured), { "X-Forwarded-Host": "evil.example", Host: "evil.example" });
    await sdk.getMe();
    expect(captured[0]?.url).toBe(`https://api.telegram.org/bot${TOKEN}/getMe`);
    expect(new URL(captured[0]?.url ?? "").origin).toBe("https://api.telegram.org");
  });
});

describe("redteam: path traversal", () => {
  test("rejects traversal sequences in method paths", () => {
    for (const hostile of ["/../getMe", "/%2e%2e/getMe", "/a%2fb", "/a%5cb", "/..%2fgetMe", "/getMe/../../x"]) {
      expect(() => buildUrl("https://api.telegram.org", TOKEN, hostile)).toThrow(
        /Unsafe Bot API path|Path traversal rejected/
      );
    }
  });

  test("rejects traversal sequences smuggled through the bot token", () => {
    expect(() => buildUrl("https://api.telegram.org", "../../etc", "/getMe")).toThrow(/unsafe characters/);
    expect(() => buildUrl("https://api.telegram.org", "123:abc/../../x", "/getMe")).toThrow(/unsafe characters/);
  });
});

describe("redteam: prototype pollution", () => {
  test("safeJsonStringify drops __proto__ and constructor.prototype keys at every depth", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":2}},"safe":{"__proto__":{"x":1},"keep":true}}'
    );
    const encoded = safeJsonStringify(hostile);
    expect(encoded.includes("__proto__")).toBe(false);
    expect(encoded.includes("polluted")).toBe(false);
    expect(JSON.parse(encoded)).toEqual({ safe: { keep: true } });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("strips polluting keys from outgoing request bodies without mutating the input", async () => {
    const captured: Captured[] = [];
    const sdk = client(capturingFetch(captured));
    const payload = JSON.parse(
      '{"chat_id":1,"text":"hi","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"x":1}}}}'
    );
    await sdk.sendMessage(payload);
    const sent = JSON.parse(captured[0]?.body ?? "{}");
    expect(sent).toEqual({ chat_id: 1, text: "hi", nested: {} });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(payload, "__proto__")).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CR/LF in custom headers", async () => {
    const sdk = client(capturingFetch([]), { "X-Test": "value\r\nX-Injected: 1" });
    await expect(sdk.getMe()).rejects.toThrow(/CR or LF/);
    const sdk2 = client(capturingFetch([]), { "X-Test": "value\nX-Injected: 1" });
    await expect(sdk2.getMe()).rejects.toThrow(/CR or LF/);
  });
});

describe("redteam: ReDoS, oversized and deep payloads", () => {
  test("assertPayloadBudget rejects deep nesting and oversized trees", () => {
    expect(() => assertPayloadBudget(nest(MAX_PAYLOAD_DEPTH + 5, "leaf"))).toThrow(/depth budget/);
    const wide = { items: Array.from({ length: MAX_PAYLOAD_NODES }, (_value, index) => index) };
    expect(() => assertPayloadBudget(wide)).toThrow(/node budget/);
    expect(() => assertPayloadBudget(nest(2, "ok"))).not.toThrow();
  });

  test("MCP schema rejects deep, oversized and over-long JSON payloads", () => {
    const media = MCP_TOOLS_BY_NAME.get("edit_message_media");
    const hostileDeep = { media: nest(MAX_PAYLOAD_DEPTH + 5, "leaf") };
    expect(media?.inputSchema.safeParse(hostileDeep).success).toBe(false);
    const hostileLong = { media: { blob: "A".repeat(MAX_PAYLOAD_DEPTH * 100_000) } };
    expect(media?.inputSchema.safeParse(hostileLong).success).toBe(false);
    expect(media?.inputSchema.safeParse({ media: { type: "photo", media: "attach://x" } }).success).toBe(true);
  });

  test("tool handlers reject over-budget payloads before schema parsing", async () => {
    const sdk = client(capturingFetch([]));
    const deepArgs = nest(MAX_PAYLOAD_DEPTH + 5, "leaf");
    const message = await captureMessage(() => callMcpTool("edit_message_media", { media: deepArgs }, sdk));
    expect(message).toMatch(/depth budget/);
  });

  test("URL-shaped schema fields reject non-http schemes", () => {
    const webhook = MCP_TOOLS_BY_NAME.get("set_webhook");
    expect(webhook?.inputSchema.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
    expect(webhook?.inputSchema.safeParse({ url: "http://plain.example" }).success).toBe(false);
    expect(webhook?.inputSchema.safeParse({ url: "https://ok.example" }).success).toBe(true);
    const callback = MCP_TOOLS_BY_NAME.get("answer_callback_query");
    expect(callback?.inputSchema.safeParse({ callback_query_id: "1", url: "data:text/html,<script>" }).success).toBe(
      false
    );
    expect(callback?.inputSchema.safeParse({ callback_query_id: "1", url: "https://ok.example" }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts the bot token from API error descriptions", async () => {
    const fetchImpl = capturingFetch([], {
      status: 401,
      json: { ok: false, error_code: 401, description: `Unauthorized for bot${TOKEN}` },
    });
    const sdk = client(fetchImpl);
    const message = await captureMessage(() => sdk.getMe());
    expect(message.includes(TOKEN)).toBe(false);
    expect(message.includes("[REDACTED]")).toBe(true);
  });

  test("redacts the bot token from transport failures", async () => {
    const sdk = client(throwingFetch(`connect ECONNREFUSED https://api.telegram.org/bot${TOKEN}/getMe`));
    const message = await captureMessage(() => sdk.getMe());
    expect(message.includes(TOKEN)).toBe(false);
    expect(message.includes("ECONNREFUSED")).toBe(true);
  });

  test("concurrent refreshes share one in-flight rotation", async () => {
    const sdk = client(capturingFetch([]));
    let calls = 0;
    const rotate = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "999:ROTATED-TOKEN";
    };
    const results = await Promise.all([sdk.refreshToken(rotate), sdk.refreshToken(rotate), sdk.refreshToken(rotate)]);
    expect(calls).toBe(1);
    expect(results).toEqual(["999:ROTATED-TOKEN", "999:ROTATED-TOKEN", "999:ROTATED-TOKEN"]);
  });

  test("a stale refresh can never overwrite a newer token", async () => {
    const captured: Captured[] = [];
    const sdk = client(capturingFetch(captured));
    const slow = sdk.refreshToken(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return "111:SLOW-TOKEN";
    });
    await sdk.refreshToken("222:FAST-TOKEN");
    await slow;
    await sdk.getMe();
    expect(captured[0]?.url).toBe("https://api.telegram.org/bot222:FAST-TOKEN/getMe");
  });

  test("rejects unsafe tokens supplied to refreshToken", async () => {
    const sdk = client(capturingFetch([]));
    await expect(sdk.refreshToken("bad token\r\nInjected: 1")).rejects.toThrow(/unsafe characters/);
  });
});
