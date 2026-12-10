import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SlackApiError, SlackClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { SearchResponse } from "../src/types";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): SlackClient {
  return new SlackClient({
    baseUrl: "https://slack.com/api",
    token: "xoxb-test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const happyPayload: SearchResponse = {
  ok: true,
  results: [{ message: "deploy finished", permalink: "https://example.slack.com/archives/C1/p1" }],
};

describe("SlackClient", () => {
  test("searchMessages posts JSON to the search path with a bearer token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, happyPayload));
    const client = makeClient(fetch);
    const result = await client.searchMessages({ query: "deploy" });
    expect(result).toEqual(happyPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://slack.com/api/ai.alpha.search.messages");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer xoxb-test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "deploy" });
  });

  test("searchMessages tolerates a response without results", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const result = await client.searchMessages({ query: "nothing" });
    expect(result.ok).toBe(true);
    expect(result.results).toBeUndefined();
  });

  test("surfaces a Slack ok:false body as a SlackApiError with its code", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { ok: false, error: "invalid_auth" }));
    const client = makeClient(fetch);
    const err = await client.searchMessages({ query: "deploy" }).catch((e: unknown) => e);
    expect(err instanceof SlackApiError).toBe(true);
    const apiError = err as SlackApiError;
    expect(apiError.status).toBe(200);
    expect(apiError.code).toBe("invalid_auth");
  });

  test("retries a 429 response honouring Retry-After and succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { ok: false, error: "ratelimited" }, { "Retry-After": "0" }) : jsonResponse(200, happyPayload)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.searchMessages({ query: "deploy" });
    expect(result).toEqual(happyPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries a ratelimited ok:false body", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { ok: false, error: "ratelimited" }) : jsonResponse(200, happyPayload)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.searchMessages({ query: "deploy" });
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("does not retry non retryable HTTP failures", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { ok: false, error: "unknown_method" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    const err = await client.searchMessages({ query: "deploy" }).catch((e: unknown) => e);
    expect(err instanceof SlackApiError).toBe(true);
    expect((err as SlackApiError).status).toBe(404);
    expect(calls).toHaveLength(1);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, happyPayload));
    let counter = 0;
    const client = new SlackClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `xoxb-${counter}`;
      },
    });
    await client.searchMessages({ query: "first" });
    await client.searchMessages({ query: "second" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer xoxb-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer xoxb-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new SlackClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5 });
    const err = await client.searchMessages({ query: "slow" }).catch((e: unknown) => e);
    expect(err instanceof Error).toBe(true);
    expect((err as Error).message).toBe("aborted");
  });
});

describe("buildUrl", () => {
  test("appends query parameters and skips undefined values", () => {
    const url = buildUrl("https://slack.com/api", "/ai.alpha.search.messages", undefined, { limit: 10, cursor: undefined });
    expect(url).toBe("https://slack.com/api/ai.alpha.search.messages?limit=10");
  });

  test("encodes path parameters", () => {
    const url = buildUrl("https://slack.com/api", "/conversations/{channel}", { channel: "C 1" });
    expect(url).toBe("https://slack.com/api/conversations/C%201");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://slack.com/api", "/conversations/{channel}", { channel: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/ai.alpha.search.messages")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://slack.com/api", "/conversations/{channel}")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("search_messages handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, happyPayload));
    const client = makeClient(fetch);
    const result = await callMcpTool("search_messages", { body: { query: "deploy" } }, client);
    expect(result).toEqual(happyPayload);
    expect(calls[0]?.url).toBe("https://slack.com/api/ai.alpha.search.messages");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "deploy" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("search_messages");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { query: "" } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { query: "ok", extra: 1 } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { query: "ok" } }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, happyPayload));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-slack.com-openai-v1-openapi", "test"))).toBe(true);
  });
});
