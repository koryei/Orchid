import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  type FetchLike,
  type JsonObject,
  type WatcherParams,
} from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { redactSecrets, safeBaseUrl, safeJsonBody, safeSegment, sanitizeJson } from "../src/security";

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

const WATCHER_PARAMS: WatcherParams = {
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
};

const SECRET_TOKEN = "secr3t-bearer-value";

describe("red team: SSRF and origin override", () => {
  test("refuses absolute-URL path parameters that would override the origin", () => {
    const client = new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.networkWatchersGet({ ...WATCHER_PARAMS, networkWatcherName: "https://evil.test/steal" })
    ).toThrow("Path traversal rejected");
    expect(() =>
      client.networkWatchersGet({ ...WATCHER_PARAMS, networkWatcherName: "//evil.test/steal" })
    ).toThrow("Path traversal rejected");
  });

  test("refuses non-http base URLs, embedded credentials and origin override", () => {
    expect(() => new NetworkWatcherClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new NetworkWatcherClient({ baseUrl: "https://user:pw@management.azure.com" })).toThrow(
      "must not embed credentials"
    );
    expect(() => safeBaseUrl("ftp://example.test")).toThrow("Unsupported protocol");
    const client = new NetworkWatcherClient({
      baseUrl: "https://management.azure.com",
      fetch: mockFetch(() => json({})).fetch,
    });
    expect(client.buildUrl("/%2F%2Fevil.test/subscriptions/x").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("subscriptions/x")).toThrow("must be absolute");
    expect(() => client.buildUrl("/subscriptions/x\r\nHost: evil.test")).toThrow("Illegal character in endpoint path");
  });
});

describe("red team: path traversal", () => {
  test("rejects every encoded traversal variant in a path parameter", () => {
    for (const attack of ["../secrets", "..%2fsecrets", "%2e%2e/secrets", "%252e%252e/secrets", "a/../../b", "..\\win"]) {
      expect(() => safeSegment(attack, "networkWatcherName")).toThrow();
    }
  });

  test("a traversal attempt never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch });
    await expect(
      client.packetCapturesGet({ ...WATCHER_PARAMS, packetCaptureName: "%2e%2e%2fadmin" })
    ).rejects.toThrow("Path traversal rejected");
    expect(calls).toHaveLength(0);
  });

  test("legitimate values are still encoded and accepted", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "nw" }));
    const client = new NetworkWatcherClient({ fetch });
    await client.networkWatchersGet({ subscriptionId: "sub id", resourceGroupName: "rg 1", networkWatcherName: "nw/1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/nw%2F1"
    );
    expect(safeSegment("plain-name_1.2", "x")).toBe("plain-name_1.2");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in JSON bodies", () => {
    const protoAttack = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => safeJsonBody(protoAttack)).toThrow("forbidden key");
    const ctorAttack = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => safeJsonBody(ctorAttack)).toThrow("forbidden key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested payloads are copied into null-prototype objects", () => {
    const clean = sanitizeJson({ tags: { a: "b" }, list: [{ c: 1 }] }) as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(JSON.stringify(clean)).toBe('{"tags":{"a":"b"},"list":[{"c":1}]}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP handler refuses a prototype-polluting tool payload", async () => {
    const tools = createMcpTools(new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_update_tags");
    if (!tool) {
      throw new Error("network_watchers_update_tags tool missing");
    }
    const protoPayload = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg1","networkWatcherName":"nw1","body":{"__proto__":{"x":"1"}}}'
    ) as unknown;
    const protoResult = await tool.handler(protoPayload);
    expect(protoResult.isError).toBe(true);
    expect(protoResult.content[0]?.text).toContain("forbidden key");
    const ctorPayload = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg1","networkWatcherName":"nw1","body":{"constructor":"1"}}'
    ) as unknown;
    const ctorResult = await tool.handler(ctorPayload);
    expect(ctorResult.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in custom headers and in the bearer token", async () => {
    const injected = new NetworkWatcherClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injected.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const tokenInjection = new NetworkWatcherClient({
      fetch: mockFetch(() => json({})).fetch,
      accessToken: "abc\r\nX-Evil: 1",
    });
    await expect(tokenInjection.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects CRLF and control characters in query parameters", () => {
    const client = new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/x", { "api-version": "2018-12-01\r\nX: 1" })).toThrow(
      "Illegal character in query parameter"
    );
  });
});

describe("red team: ReDoS and denial of service", () => {
  test("deeply nested JSON is rejected before serialisation", () => {
    let deep: unknown = 1;
    for (let index = 0; index < 200; index += 1) {
      deep = { a: deep };
    }
    expect(() => safeJsonBody(deep)).toThrow("nesting too deep");
  });

  test("oversized payloads and path parameters are rejected quickly", () => {
    const huge = { blob: "x".repeat(1_100_000) };
    expect(() => safeJsonBody(huge)).toThrow("too large");
    expect(() => safeSegment("a".repeat(300), "subscriptionId")).toThrow("too long");
  });

  test("MCP schema rejects oversized strings without catastrophic backtracking", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const started = Date.now();
    const result = tool.inputSchema.safeParse({ ...WATCHER_PARAMS, subscriptionId: "a".repeat(100_000) });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("error messages and MCP results never echo the bearer token", async () => {
    const failing = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const tool = createMcpTools(new NetworkWatcherClient({ fetch: failing.fetch, accessToken: SECRET_TOKEN }))[0];
    if (!tool) {
      throw new Error("first MCP tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    expect(JSON.stringify(result)).not.toContain(SECRET_TOKEN);
    expect(redactSecrets(`Authorization: Bearer ${SECRET_TOKEN}`)).toBe("Authorization: [redacted]");
    expect(redactSecrets(`token=${SECRET_TOKEN}`)).toBe("token=[redacted]");
  });

  test("the token is sent once per request even under concurrent calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new NetworkWatcherClient({ fetch, accessToken: SECRET_TOKEN });
    await Promise.all([
      client.networkWatchersListAll({ subscriptionId: "sub" }),
      client.networkWatchersListAll({ subscriptionId: "sub" }),
      client.networkWatchersGet(WATCHER_PARAMS),
    ]);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET_TOKEN}`);
    }
    const failing = mockFetch(() => json({ error: {} }, 500));
    const errorClient = new NetworkWatcherClient({ fetch: failing.fetch, accessToken: SECRET_TOKEN, maxRetries: 0 });
    const error = await errorClient.networkWatchersGet(WATCHER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET_TOKEN);
  });

  test("a hostile server payload cannot pollute the shared object prototype", async () => {
    const hostile = mockFetch(() => new Response('{"__proto__":{"polluted":"yes"}}', { status: 200 }));
    const client = new NetworkWatcherClient({ fetch: hostile.fetch });
    const result = (await client.networkWatchersGet(WATCHER_PARAMS)) as JsonObject;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(result)).toContain("__proto__");
  });
});
