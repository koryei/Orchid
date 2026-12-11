import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  REDACTED,
  ValidationError,
  redactSecrets,
  sanitizePayload,
  type FetchLike,
  type ResourceTags,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rgName";
const PEERING_NAME = "peeringName";
const SECRET_TOKEN = "super-secret-bearer-value-123";

describe("red team: SSRF and origin override", () => {
  test("rejects protocol-relative templates, credential base URLs and cross-scheme nextLinks", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow(ValidationError);
    expect(() => client.buildUrl("providers/Microsoft.Peering/operations")).toThrow("rooted path");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Credentials in the base URL"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    await expect(client.nextPage("http://management.azure.com/steal")).rejects.toThrow("SSRF blocked");
    await expect(client.nextPage("https://evil.test/steal")).rejects.toThrow("SSRF blocked");
  });

  test("nextPage never forwards a request to a foreign origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.nextPage("https://management.azure.com.evil.test/x")).rejects.toThrow("SSRF blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal in path parameters", () => {
  test("rejects dot, encoded dot, encoded slash and null-byte segments before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const template = "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings";
    for (const attack of ["..", ".", "../..", "%2e%2e", "%2E%2E%2f", "a%2fb", "a%5cb", "%252e%252e", "x\u0000y"]) {
      expect(() => client.buildUrl(template, { pathParams: { subscriptionId: attack } })).toThrow(ValidationError);
    }
    await expect(client.peeringsGet({ resourceGroupName: "../..", peeringName: PEERING_NAME })).rejects.toThrow(
      ValidationError
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed percent-encoding and oversized path values", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    const template = "/subscriptions/{subscriptionId}/x";
    expect(() => client.buildUrl(template, { pathParams: { subscriptionId: "%zz" } })).toThrow("Malformed percent");
    expect(() => client.buildUrl(template, { pathParams: { subscriptionId: "a".repeat(4096) } })).toThrow(
      "Path parameter too long"
    );
    expect(client.buildUrl(template, { pathParams: { subscriptionId: "safe-name_1" } }).pathname).toBe(
      "/subscriptions/safe-name_1/x"
    );
  });
});

describe("red team: prototype pollution", () => {
  test("sanitizePayload strips __proto__, constructor and prototype keys recursively", () => {
    const attack = JSON.parse(
      '{"tags":{"__proto__":{"polluted":true},"ok":"v"},"constructor":{"prototype":{"polluted":true}}}'
    );
    const clean = sanitizePayload(attack) as Record<string, Record<string, unknown>>;
    expect(Object.keys(clean.tags ?? {})).toEqual(["ok"]);
    expect(Object.prototype.hasOwnProperty.call(clean, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("request bodies and query strings never carry poisoning keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PEERING_NAME }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const body = JSON.parse('{"tags":{"ok":"v"},"__proto__":{"polluted":true}}') as unknown as ResourceTags;
    await client.peeringsUpdate({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME, body });
    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(JSON.parse(sent)).toEqual({ tags: { ok: "v" } });
    const url = client.buildUrl("/x", { query: JSON.parse('{"__proto__":"1","constructor":"2","keep":"3"}') });
    expect(url.searchParams.get("keep")).toBe("3");
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("constructor")).toBeNull();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in header names, header values and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(
      new OrchidClient({ fetch, headers: { "x-bad": "a\r\nSet-Cookie: pwned=1" } }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(new OrchidClient({ fetch, headers: { "x-bad\r\nInjected": "v" } }).operationsList()).rejects.toThrow(
      "Invalid CRLF sequence in header name"
    );
    await expect(new OrchidClient({ fetch, token: "abc\r\nX-Injected: 1" }).operationsList()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF smuggled through query values", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() => client.buildUrl("/x", { query: { "api-version": "2019-03-01-preview\r\nX-Injected: 1" } })).toThrow(
      "Invalid control character in query parameter"
    );
  });
});

describe("red team: ReDoS, oversized payloads and deep nesting", () => {
  test("MCP schemas refuse deeply nested input without recursion", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("peerings_get", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum depth");
  });

  test("MCP schemas refuse oversized strings, records and arrays quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const started = Date.now();
    const oversized = await server.callTool("peerings_get", {
      resourceGroupName: "a".repeat(1_000_000),
      peeringName: PEERING_NAME,
    });
    const hugeTagKey = await server.callTool("peerings_update", {
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: JSON.parse(`{"tags":{"${"k".repeat(2000)}":"v"}}`),
    });
    const manyTags = await server.callTool("peerings_update", {
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: { tags: Object.fromEntries(Array.from({ length: 500 }, (_v, i) => [`t${i}`, "v"])) },
    });
    expect(oversized.isError).toBe(true);
    expect(hugeTagKey.isError).toBe(true);
    expect(manyTags.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("control characters in MCP path segments are refused", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("peerings_get", {
      resourceGroupName: "rg\r\nX-Injected: 1",
      peeringName: PEERING_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Control characters are not allowed");
  });
});

describe("red team: token leakage and concurrent refresh race", () => {
  test("transport errors never echo the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket reset while sending ${SECRET_TOKEN}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: SECRET_TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).toContain(REDACTED);
  });

  test("ApiError messages and redactSecrets scrub credential shapes", () => {
    const error = new ApiError(`HTTP 401 for GET /x (Bearer ${SECRET_TOKEN})`, 401, {
      message: `token=${SECRET_TOKEN}`,
    });
    expect(error.message).not.toContain(SECRET_TOKEN);
    expect(error.message).toContain(REDACTED);
    const redacted = redactSecrets("Authorization: Bearer abc.def.ghi client_secret=zzz");
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).not.toContain("zzz");
  });

  test("concurrent 401 responses trigger exactly one token refresh", async () => {
    let refreshCalls = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer fresh-token" ? json({ value: [] }) : json({ code: "Expired" }, 401);
    });
    const client = new OrchidClient({
      fetch,
      token: "stale-token",
      maxRetries: 2,
      refreshToken: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshCalls).toBe(1);
    expect(calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh-token").length).toBe(5);
  });

  test("a failed refresh never leaks the token and surfaces the HTTP error", async () => {
    const { fetch } = mockFetch(() => json({ code: "Expired" }, 401));
    const client = new OrchidClient({
      fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => undefined,
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain("stale-token");
  });

  test("every MCP tool schema is strict and rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });
});
