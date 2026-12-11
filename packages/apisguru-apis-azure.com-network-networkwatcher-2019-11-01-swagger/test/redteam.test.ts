import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ value: [{ name: "nw" }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function failingFetch(status: number, body: string): FetchLike {
  return async () => new Response(body, { status });
}

const WATCHER_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const BASE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", networkWatcherName: "nw-1" };

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute-URL path parameters that would retarget the request host", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(WATCHER_PATH, { ...BASE, resourceGroupName: "https://evil.example" })
    ).toThrow("Path traversal or control character blocked");
    expect(() =>
      client.buildUrl(WATCHER_PATH, { ...BASE, networkWatcherName: "//evil.example/steal" })
    ).toThrow("Path traversal or control character blocked");
  });

  test("rejects baseUrl overrides with embedded credentials or non-HTTP protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl(
      LIST_ALL_PATH,
      { subscriptionId: "sub-1" }
    )).toThrow("Base URL must not contain credentials");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl(
      LIST_ALL_PATH,
      { subscriptionId: "sub-1" }
    )).toThrow("Unsupported protocol: file:");
  });
});

describe("redteam: path traversal", () => {
  test("blocks raw, percent-encoded and slash-encoded dot segments in path parameters", () => {
    const client = new OrchidClient();
    for (const payload of ["../../secrets", "%2e%2e%2fsecrets", "..%5c..%5cwin", "a%00b", "a\nb"]) {
      expect(() => client.buildUrl(WATCHER_PATH, { ...BASE, networkWatcherName: payload })).toThrow(
        "Path traversal or control character blocked"
      );
    }
  });

  test("keeps a legitimate encoded name inside the management.azure.com origin", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(WATCHER_PATH, { ...BASE, networkWatcherName: "nw (prod) 1" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.endsWith(`/networkWatchers/${encodeURIComponent("nw (prod) 1")}`)).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in query parameters", () => {
    const client = new OrchidClient();
    const protoQuery: Record<string, string> = JSON.parse('{"__proto__":"polluted"}');
    expect(() => client.buildUrl(LIST_ALL_PATH, { subscriptionId: "sub-1" }, protoQuery)).toThrow(
      "Prototype pollution key blocked in query: __proto__"
    );
    expect(() => client.buildUrl(LIST_ALL_PATH, { subscriptionId: "sub-1" }, { constructor: "polluted" })).toThrow(
      "Prototype pollution key blocked in query: constructor"
    );
  });

  test("rejects prototype pollution keys nested in the request body without polluting prototypes", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}');
    await expect(client.networkWatchersCreateOrUpdate(BASE, hostile)).rejects.toThrow(
      "Prototype pollution key blocked in request body: __proto__"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("MCP schema rejects prototype pollution payloads before the SDK is called", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_create_or_update", {
      ...BASE,
      body: JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values and in the bearer token", async () => {
    const { fetch, calls } = mockFetch();
    const headerClient = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(headerClient.networkWatchersListAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const tokenClient = new OrchidClient({ fetch, accessToken: "token\nX-Injected: 1" });
    await expect(tokenClient.networkWatchersListAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects header names containing separators", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Bad: Injected": "value" } });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("MCP schema rejects deeply nested bodies instead of recursing unbounded", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("network_watchers_get_topology", { ...BASE, body: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum nesting depth");
  });

  test("MCP schema rejects oversized names quickly and hostile api versions", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const started = performance.now();
    const oversized = tool.inputSchema.safeParse({ ...BASE, networkWatcherName: "a".repeat(200_000) });
    const elapsed = performance.now() - started;
    expect(oversized.success).toBe(false);
    expect(elapsed).toBeLessThan(500);
    const hostileApiVersion = tool.inputSchema.safeParse({ ...BASE, apiVersion: "2019-11-01\u0000" });
    expect(hostileApiVersion.success).toBe(false);
  });
});

describe("redteam: auth token leakage and OAuth refresh race", () => {
  test("redacts the bearer token echoed back by the server from SDK error messages", async () => {
    const secret = "super-secret-token-value";
    const fetch: FetchLike = async () => new Response(`bad token ${secret}`, { status: 500 });
    const client = createClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.networkWatchersListAll({ subscriptionId: "sub-1" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("redacts tokens from MCP tool error text", async () => {
    const fetch = failingFetch(401, JSON.stringify({ error: "invalid", access_token: "abcdefghijklmnop" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_list_all", { subscriptionId: "sub-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("abcdefghijklmnop")).toBe(false);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    const { fetch, calls } = mockFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.networkWatchersListAll({ subscriptionId: "sub-1" }),
      client.networkWatchersListAll({ subscriptionId: "sub-1" }),
      client.networkWatchersListAll({ subscriptionId: "sub-1" }),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failing refresh rejects the waiter without caching a broken token", async () => {
    const { fetch } = mockFetch();
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-2";
      },
    });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub-1" })).rejects.toThrow("refresh failed");
    const retried = await client.networkWatchersListAll({ subscriptionId: "sub-1" });
    expect(retried).toEqual({ value: [{ name: "nw" }] });
    expect(attempts).toBe(2);
  });
});
