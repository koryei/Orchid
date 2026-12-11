import { describe, expect, test } from "bun:test";
import { SemantriaClient, createClient, type FetchLike, type QueryValue } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function query(value: string): Record<string, QueryValue> {
  return JSON.parse(`{"config_id":${JSON.stringify(value)}}`) as Record<string, QueryValue>;
}

describe("red-team: SSRF and origin override", () => {
  test("blocks credential-bearing, query-bearing and non-HTTP base URLs", () => {
    expect(() => new SemantriaClient({ baseUrl: "https://user:pass@api.semantria.com" })).toThrow("credentials");
    expect(() => new SemantriaClient({ baseUrl: "https://api.semantria.com/?next=https://evil.test" })).toThrow(
      "query"
    );
    expect(() => new SemantriaClient({ baseUrl: "javascript:alert(1)" })).toThrow("Unsupported protocol");
    expect(() => new SemantriaClient({ baseUrl: "https://api.semantria.com/#frag" })).toThrow("fragment");
    expect(() => new SemantriaClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
    expect(() => new SemantriaClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });

  test("keeps the request origin pinned when path and query values look like hosts", () => {
    const client = createClient({ baseUrl: "https://api.semantria.com" });
    const url = client.buildUrl(
      "/document/{document_id}.{content_type}",
      { document_id: "doc@evil.test", content_type: "json" },
      query("//evil.test")
    );
    expect(url.origin).toBe("https://api.semantria.com");
    expect(url.hostname).toBe("api.semantria.com");
    expect(url.pathname).toBe("/document/doc%40evil.test.json");
    expect(url.searchParams.get("config_id")).toBe("//evil.test");
    expect(() =>
      client.buildUrl("/status.{content_type}", { content_type: "jsonhttps:%2F%2Fevil.test" })
    ).toThrow("Invalid path parameter");
    expect(() => client.buildUrl("status.{content_type}", { content_type: "json" })).toThrow(
      "Invalid endpoint template"
    );
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot-dot, encoded slashes and encoded dot segments in path parameters", () => {
    const client = createClient();
    const hostile = [
      "../admin",
      "..%2fadmin",
      "%2e%2e/admin",
      "%2e%2e%2fadmin",
      "..\\admin",
      "%2e%2e%5cadmin",
      "a%2Fb",
      "a%5Cb",
      "....//",
      "..",
    ];
    for (const value of hostile) {
      expect(() =>
        client.buildUrl("/document/{document_id}.{content_type}", { document_id: value, content_type: "json" })
      ).toThrow("Invalid path parameter");
    }
    expect(() => client.buildUrl("/document/{document_id}.{content_type}", { document_id: "", content_type: "json" })).toThrow(
      "Missing path parameter"
    );
    expect(() =>
      client.buildUrl("/document/{document_id}.{content_type}", { document_id: "a".repeat(513), content_type: "json" })
    ).toThrow("too long");
    expect(() =>
      client.buildUrl("/document/{document_id}.{content_type}", { document_id: "doc\u0000id", content_type: "json" })
    ).toThrow("Invalid path parameter");
  });

  test("rejects CRLF in query values before they reach the wire", () => {
    const client = createClient();
    expect(() =>
      client.buildUrl("/status.{content_type}", { content_type: "json" }, query("a\r\nX-Evil: 1"))
    ).toThrow("Invalid query parameter");
    expect(() =>
      client.buildUrl("/status.{content_type}", { content_type: "json" }, query("a\u0000b"))
    ).toThrow("Invalid query parameter");
  });
});

describe("red-team: prototype pollution", () => {
  test("blocks __proto__ and constructor.prototype in query keys and JSON payloads", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "b1" }]));
    const client = new SemantriaClient({ fetch });
    const hostileQuery = JSON.parse('{"__proto__": "polluted"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/status.{content_type}", { content_type: "json" }, hostileQuery)).toThrow(
      "Forbidden query parameter"
    );
    const hostilePayload = JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, unknown>;
    await expect(client.addBlacklist([hostilePayload])).rejects.toThrow("Forbidden payload key");
    const nested = JSON.parse('{"a": {"constructor": {"prototype": {"polluted": true}}}}') as Record<string, unknown>;
    await expect(client.addBlacklist([nested])).rejects.toThrow("Forbidden payload key");
    const deep = JSON.parse('{"a": {"b": {"c": 1}}}') as Record<string, unknown>;
    await client.addBlacklist([deep]);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual([{ a: { b: { c: 1 } } }]);
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("rejects hostile objects in MCP tool inputs without polluting Object.prototype", async () => {
    const { fetch } = mockFetch(() => json([{ id: "b1" }]));
    const server = createMcpServer(new SemantriaClient({ fetch }));
    const protoInput = JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, unknown>;
    const strictResult = await server.callTool("get_status", protoInput);
    expect(strictResult.isError).toBe(true);
    const smuggling = await server.callTool("add_blacklist", {
      items: [JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, unknown>],
    });
    expect(smuggling.isError).toBe(true);
    expect(smuggling.content[0]?.text).toContain("Forbidden payload key");
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and malformed header names in auth and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4.0" }));
    const crlf = new SemantriaClient({ fetch, maxRetries: 0, headers: { "X-Auth": "Bearer token\r\nX-Evil: 1" } });
    await expect(crlf.getStatus()).rejects.toThrow("CRLF");
    const nul = new SemantriaClient({ fetch, maxRetries: 0, headers: { "X-Auth": "good\u0000bad" } });
    await expect(nul.getStatus()).rejects.toThrow("CRLF");
    const badName = new SemantriaClient({ fetch, maxRetries: 0, headers: { "X Bad": "value" } });
    await expect(badName.getStatus()).rejects.toThrow("Invalid header name");
    const emptyName = new SemantriaClient({ fetch, maxRetries: 0, headers: { "": "value" } });
    await expect(emptyName.getStatus()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
    const clean = new SemantriaClient({ fetch, maxRetries: 0, headers: { "X-Auth": "Bearer ok" } });
    await clean.getStatus();
    expect(calls[0]?.headers.get("X-Auth")).toBe("Bearer ok");
  });
});

describe("red-team: ReDoS and resource exhaustion in MCP schemas", () => {
  test("rejects oversized payloads, deep nesting, huge lists and pathological strings", async () => {
    const { fetch } = mockFetch(() => json({ api_version: "4.0" }));
    const server = createMcpServer(new SemantriaClient({ fetch }));

    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let index = 0; index < 64; index += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    const deepResult = await server.callTool("add_blacklist", { items: [deep] });
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("depth");

    const oversized = await server.callTool("add_blacklist", { items: [{ blob: "x".repeat(70_000) }] });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("size");

    const manyItems = await server.callTool("add_blacklist", {
      items: Array.from({ length: 1001 }, (_value, index) => ({ id: String(index) })),
    });
    expect(manyItems.isError).toBe(true);

    const hugeText = await server.callTool("queue_document", { document: { id: "d1", text: "a".repeat(200_001) } });
    expect(hugeText.isError).toBe(true);

    const longId = await server.callTool("cancel_document", { documentId: "a".repeat(129) });
    expect(longId.isError).toBe(true);

    const started = Date.now();
    const redos = await server.callTool("get_features", { language: `${"a".repeat(128)}!` });
    expect(redos.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(250);
  });
});

describe("red-team: credential leakage", () => {
  test("redacts API key and secret from SDK errors", async () => {
    const apiKey = "super-secret-key";
    const apiSecret = "super-secret-value";
    const leaky: FetchLike = async (input) => {
      throw new Error(`connect failed for ${String(input)}`);
    };
    const client = new SemantriaClient({ fetch: leaky, apiKey, apiSecret, maxRetries: 0 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(apiKey);
    expect(message).not.toContain(apiSecret);
    expect(message).toContain("[REDACTED]");
  });

  test("bounds and redacts MCP tool error text", async () => {
    const leaky: FetchLike = async (input) => {
      throw new Error(`boom ${String(input)} ${"z".repeat(2000)}`);
    };
    const server = createMcpServer(new SemantriaClient({ fetch: leaky, apiKey: "leaky-key", maxRetries: 0 }));
    const result = await server.callTool("get_status", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("leaky-key");
    expect(text).toContain("[truncated]");
    expect(text.length).toBeLessThan(700);
    const unknown = await server.callTool("no_such_tool?key=leaky-key", {});
    expect(unknown.content[0]?.text).not.toContain("leaky-key");
  });
});

describe("red-team: concurrent retry and refresh races", () => {
  test("shares one backoff gate across concurrent retries instead of stampeding", async () => {
    let call = 0;
    const { fetch, calls } = mockFetch(() => {
      call += 1;
      return call <= 2 ? json({ message: "busy" }, 503, { "Retry-After": "0" }) : json({ api_version: "4.0" });
    });
    const client = new SemantriaClient({ fetch, baseDelayMs: 300, maxRetries: 1 });
    const started = Date.now();
    const [first, second] = await Promise.all([client.getStatus(), client.getSubscription()]);
    const elapsed = Date.now() - started;
    expect(first.api_version).toBe("4.0");
    expect(second).toEqual({ api_version: "4.0" });
    expect(calls).toHaveLength(4);
    expect(elapsed).toBeGreaterThanOrEqual(250);
    expect(elapsed).toBeLessThan(550);
  });
});
