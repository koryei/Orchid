import { describe, expect, test } from "bun:test";
import { BillbeeApiError, BillbeeClient, buildUrl, isSafeKey } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { QueryParams } from "../src/types";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Recording mock transport replaying scripted responses. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { apiKey?: string; headers?: Record<string, string> } = {}
): BillbeeClient {
  return new BillbeeClient({
    baseUrl: "https://api.billbee.io",
    apiKey: extra.apiKey ?? "test-api-key",
    headers: extra.headers,
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
  });
}

const BASE = "https://api.billbee.io";

/** Builds an object nested `depth` levels deep. */
function nest(depth: number): Record<string, unknown> {
  let value: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i++) {
    value = { child: value };
  }
  return value;
}

describe("redteam: SSRF and origin pinning", () => {
  test("rejects a base URL carrying embedded credentials or a non-http scheme", () => {
    expect(() => buildUrl("https://user:secret@api.billbee.io", "/api/v1/products")).toThrow("credentials");
    expect(() => buildUrl("javascript:alert(1)", "/api/v1/products")).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/api/v1/products")).toThrow();
  });

  test("keeps an absolute URL smuggled through a path parameter inside the pinned origin", () => {
    const url = buildUrl(BASE, "/api/v1/products/{id}", { id: "https://evil.test/steal" });
    const parsed = new URL(url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.host).toBe("api.billbee.io");
    expect(url).not.toContain("//evil.test");
    expect(parsed.pathname).toBe("/api/v1/products/https%3A%2F%2Fevil.test%2Fsteal");
  });

  test("rejects a path that would escape the configured base path", () => {
    expect(() => buildUrl("https://proxy.test/billbee", "/../admin")).toThrow();
    const ok = buildUrl("https://proxy.test/billbee", "/api/v1/orders");
    expect(new URL(ok).pathname).toBe("/billbee/api/v1/orders");
  });

  test("drops query keys that could rewrite an object prototype", () => {
    const query = JSON.parse('{"__proto__":"evil","constructor":"evil","page":2}') as QueryParams;
    const url = buildUrl(BASE, "/api/v1/events", undefined, query);
    expect(url).toContain("page=2");
    expect(url).not.toContain("__proto__");
    expect(url).not.toContain("constructor");
    expect(isSafeKey("__proto__")).toBe(false);
    expect(isSafeKey("page")).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("rejects bare dot segments in path parameters", () => {
    expect(() => buildUrl(BASE, "/api/v1/products/{id}", { id: ".." })).toThrow();
    expect(() => buildUrl(BASE, "/api/v1/products/{id}", { id: "." })).toThrow();
  });

  test("encodes traversal and encoded-slash payloads into one inert segment", () => {
    const cases = ["../../etc/passwd", "..%2f..%2fadmin", "%2e%2e/%2e%2e/admin", "a/b/../../c"];
    for (const payload of cases) {
      const parsed = new URL(buildUrl(BASE, "/api/v1/products/{id}", { id: payload }));
      expect(parsed.origin).toBe(BASE);
      expect(parsed.pathname.startsWith("/api/v1/products/")).toBe(true);
      const segment = parsed.pathname.slice("/api/v1/products/".length);
      expect(segment).not.toContain("/");
      expect(segment).not.toBe("..");
      expect(segment).not.toBe(".");
    }
  });

  test("rejects empty and CRLF-bearing path parameters", () => {
    expect(() => buildUrl(BASE, "/api/v1/products/{id}", { id: "" })).toThrow();
    expect(() => buildUrl(BASE, "/api/v1/webhooks/{id}", { id: "a\r\nX-Injected: 1" })).toThrow();
    expect(() => buildUrl(BASE, "/api/v1/webhooks/{id}", { id: "a\nb" })).toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ JSON body does not pollute Object.prototype", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { Data: [] }));
    const client = makeClient(fetch);
    const body = JSON.parse('{"__proto__":{"polluted":true},"Term":"x"}') as Record<string, unknown>;
    await client.searchSearch(body);
    const probe: Record<string, unknown> = {};
    expect(probe["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("constructor.prototype keys are never forwarded as query parameters", () => {
    const query = JSON.parse('{"constructor":"x","prototype":"y","page":1}') as QueryParams;
    const url = buildUrl(BASE, "/api/v1/orders", undefined, query);
    expect(url).toBe(`${BASE}/api/v1/orders?page=1`);
  });

  test("MCP handlers reject unsafe keys instead of copying them", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Data: [] }));
    const client = makeClient(fetch);
    const args = JSON.parse('{"id":1,"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(callMcpTool("customer_get_one", args, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a configured header value", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.articleGetStocks()).rejects.toThrow();
  });

  test("rejects an invalid header name", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { headers: { "Bad Header": "value" } });
    await expect(client.articleGetStocks()).rejects.toThrow();
  });

  test("rejects CRLF in the API key and in per-request headers", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { apiKey: "key\r\nX-Injected: 1" });
    await expect(client.articleGetStocks()).rejects.toThrow();
    const clean = makeClient(fetch);
    await expect(
      clean.request("GET", "/api/v1/products/stocks", { headers: { "X-Extra": "a\nb" } })
    ).rejects.toThrow();
  });

  test("never emits CR or LF into the request URL", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.eventApiGetList({ minDate: "2024-01-01\r\nX-Injected: 1" });
    const url = calls[0]?.url ?? "";
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("redteam: ReDoS and payload denial-of-service", () => {
  test("rejects a deeply nested MCP payload without unbounded recursion", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const started = performance.now();
    await expect(callMcpTool("search_search", { body: nest(5_000) }, client)).rejects.toThrow(
      /too large or too deeply nested/
    );
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("rejects an oversized MCP payload", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const huge = { Term: "x".repeat(400_000) };
    await expect(callMcpTool("search_search", { body: huge }, client)).rejects.toThrow(
      /too large or too deeply nested/
    );
  });

  test("bounds array inputs and string lengths in the Zod schemas", () => {
    const list = MCP_TOOLS_BY_NAME.get("order_api_get_list");
    expect(list?.inputSchema.safeParse({ tag: Array.from({ length: 5_000 }, () => "t") }).success).toBe(false);
    const lookup = MCP_TOOLS_BY_NAME.get("web_hook_management_lookup");
    expect(lookup?.inputSchema.safeParse({ id: "a".repeat(10_000) }).success).toBe(false);
    const images = MCP_TOOLS_BY_NAME.get("article_delete_images");
    expect(images?.inputSchema.safeParse({ body: Array.from({ length: 5_000 }, () => 1) }).success).toBe(false);
  });

  test("validates a pathological identifier string in linear time", () => {
    const lookup = MCP_TOOLS_BY_NAME.get("web_hook_management_lookup");
    const hostile = `${"a.".repeat(2_000)}\r\n\r\n${"!".repeat(2_000)}`;
    const started = performance.now();
    expect(lookup?.inputSchema.safeParse({ id: hostile }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("does not echo rejected values in MCP validation errors", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const err = await callMcpTool("customer_addresses_get_one", { id: "super-secret-value" }, client).catch(
      (e: unknown) => e
    );
    expect(err instanceof Error).toBe(true);
    const message = err instanceof Error ? err.message : "";
    expect(message).toContain("customer_addresses_get_one");
    expect(message).toContain("id");
    expect(message).not.toContain("super-secret-value");
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redacts token-like query values from error messages", async () => {
    const { fetch } = mockTransport(() => jsonResponse(400, { Message: "bad request" }));
    const client = makeClient(fetch, { apiKey: "header-secret-key" });
    const err = await client
      .request("GET", "/api/v1/events", { query: { apiKey: "query-secret-token", page: 1 } })
      .catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    const message = err instanceof Error ? err.message : "";
    expect(message).toContain("REDACTED");
    expect(message).not.toContain("query-secret-token");
    expect(message).not.toContain("header-secret-key");
  });

  test("refreshes a stale credential exactly once for concurrent 401 responses", async () => {
    let refreshes = 0;
    const seenKeys: string[] = [];
    const fetchImpl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const key = new Headers(init?.headers).get("X-Billbee-Api-Key") ?? "";
      seenKeys.push(key);
      if (key === "stale-key") {
        return jsonResponse(401, { Message: "unauthorized" });
      }
      return jsonResponse(200, { Data: [] });
    };
    const client = new BillbeeClient({
      baseUrl: BASE,
      apiKey: "stale-key",
      fetch: fetchImpl as typeof globalThis.fetch,
      maxRetries: 0,
      refreshAuth: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return "fresh-key";
      },
    });
    const results = await Promise.all([
      client.articleGetStocks(),
      client.articleGetStocks(),
      client.articleGetStocks(),
      client.articleGetStocks(),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
    expect(seenKeys.filter((key) => key === "stale-key")).toHaveLength(4);
    expect(seenKeys.filter((key) => key === "fresh-key")).toHaveLength(4);
  });

  test("a refresh hook returning a CRLF credential is rejected", async () => {
    let calls = 0;
    const fetchImpl = async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
      calls += 1;
      return calls === 1 ? jsonResponse(401, { Message: "unauthorized" }) : jsonResponse(200, {});
    };
    const client = new BillbeeClient({
      baseUrl: BASE,
      apiKey: "stale-key",
      fetch: fetchImpl as typeof globalThis.fetch,
      maxRetries: 0,
      refreshAuth: () => "bad\r\nkey",
    });
    await expect(client.articleGetStocks()).rejects.toThrow();
  });
});
