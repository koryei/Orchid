import { describe, expect, test } from "bun:test";
import { NetworkWatcherClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const WATCHER = "nw1";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), headers: new Headers(init?.headers) });
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeRecord(pairs: readonly (readonly [string, unknown])[]): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  for (const [key, value] of pairs) {
    Object.defineProperty(record, key, { value, enumerable: true, configurable: true, writable: true });
  }
  return record;
}

describe("redteam: SSRF / origin override", () => {
  test("base URL credentials are rejected and sneaky paths cannot change the origin", () => {
    expect(() => new NetworkWatcherClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Credentials in base URL are rejected"
    );
    const client = new NetworkWatcherClient();
    expect(client.buildUrl("//evil.test/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/@evil.test/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/subscriptions/../..").origin).toBe("https://management.azure.com");
    expect(() => new NetworkWatcherClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("path parameters cannot smuggle a host or protocol override", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    await expect(client.getNetworkWatcher("https://evil.test", RG, WATCHER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getNetworkWatcher(SUBSCRIPTION, "//evil.test", WATCHER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded, double-encoded and separator variants are all rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    const attacks = [
      "..",
      "../secrets",
      "..%2fsecrets",
      "%2e%2e%2fsecrets",
      "%252e%252e%252fsecrets",
      "a/b",
      "a\\b",
      "a%00b",
      "a\r\nHost: evil.test",
    ];
    for (const attack of attacks) {
      await expect(client.getNetworkWatcher(SUBSCRIPTION, RG, attack)).rejects.toThrow();
    }
    await expect(client.getNetworkWatcher(SUBSCRIPTION, RG, "%zz")).rejects.toThrow(
      "Malformed percent-encoding in path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("benign names are still percent-encoded into a single segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WATCHER }));
    const client = new NetworkWatcherClient({ fetch });
    await client.getNetworkWatcher(SUBSCRIPTION, RG, "nw 1+ü");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/networkWatchers/nw%201%2B%C3%BC")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("request bodies carrying __proto__ / constructor.prototype are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    const pollutedBody = makeRecord([["__proto__", { polluted: true }]]);
    await expect(client.createOrUpdateNetworkWatcher(SUBSCRIPTION, RG, WATCHER, pollutedBody)).rejects.toThrow(
      "Prototype pollution key rejected: __proto__"
    );
    const constructorBody = makeRecord([["constructor", makeRecord([["prototype", { polluted: true }]])]]);
    await expect(client.createOrUpdateNetworkWatcher(SUBSCRIPTION, RG, WATCHER, constructorBody)).rejects.toThrow(
      "Prototype pollution key rejected: constructor"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("deeply nested request bodies are rejected before serialization", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 80; i += 1) {
      nested = { child: nested };
    }
    await expect(client.createOrUpdateNetworkWatcher(SUBSCRIPTION, RG, WATCHER, nested)).rejects.toThrow(
      "Payload nesting too deep"
    );
  });

  test("polluted response payloads are sanitized without touching Object.prototype", async () => {
    const { fetch } = mockFetch(() => new Response('{"__proto__":{"polluted":true},"name":"nw1"}'));
    const client = new NetworkWatcherClient({ fetch });
    const result = await client.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER);
    expect(result).toEqual({ name: "nw1" });
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("query keys named __proto__ are rejected", () => {
    const client = new NetworkWatcherClient();
    const query = makeRecord([["__proto__", "x"]]) as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions", query)).toThrow("Prototype pollution key rejected: __proto__");
  });
});

describe("redteam: CRLF / header injection", () => {
  test("tokens and custom headers containing CRLF are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const badToken = new NetworkWatcherClient({ fetch, token: "abc\r\nX-Evil: 1", maxRetries: 0 });
    await expect(badToken.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const badHeader = new NetworkWatcherClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(badHeader.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const badName = new NetworkWatcherClient({ fetch, headers: { "Bad Header": "x" }, maxRetries: 0 });
    await expect(badName.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER)).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("clean headers still reach the wire unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch, token: "good-token", headers: { "X-Trace": "abc" } });
    await client.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer good-token");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });
});

describe("redteam: ReDoS / oversized payload denial of service", () => {
  test("pathologically long strings are rejected in bounded time", async () => {
    const server = createMcpServer(new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch }));
    const started = Date.now();
    const result = await server.callTool("network_watchers_get", {
      subscriptionId: "a".repeat(200_000),
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested MCP inputs are rejected", async () => {
    const server = createMcpServer(new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("network_watchers_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
      body: nested,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input nesting too deep");
  });

  test("oversized arrays and prototype keys are rejected by the MCP guard", async () => {
    const server = createMcpServer(new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch }));
    const tooMany = await server.callTool("network_watchers_list_available_providers", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
      body: { azureLocations: Array.from({ length: 5000 }, () => "eastus") },
    });
    expect(tooMany.isError).toBe(true);
    expect(tooMany.content[0]?.text).toBe("Input payload too large");

    const polluted = await server.callTool("network_watchers_list_available_providers", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
      body: makeRecord([["__proto__", { polluted: true }]]),
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toBe("Prototype pollution key rejected: __proto__");

    const hugeString = await server.callTool("network_watchers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: "w".repeat(5000),
    });
    expect(hugeString.isError).toBe(true);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("concurrent requests share a single in-flight token refresh", async () => {
    let refreshCount = 0;
    const { fetch } = mockFetch(() => json({ name: WATCHER }));
    const client = new NetworkWatcherClient({
      fetch,
      tokenProvider: async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshCount}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER))
    );
    expect(results).toHaveLength(8);
    expect(refreshCount).toBe(1);
  });

  test("token material never appears in surfaced errors", async () => {
    const secret = "super-secret-token-value";
    const client = new NetworkWatcherClient({
      fetch: mockFetch(() => json({ message: "denied" }, 403)).fetch,
      tokenProvider: async () => {
        throw new Error(`refresh failed for ${secret}`);
      },
      maxRetries: 0,
    });
    const error = await client.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(secret)).toBe(false);
    expect(message.startsWith("Token acquisition failed")).toBe(true);

    const server = createMcpServer(client);
    const result = await server.callTool("network_watchers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(secret)).toBe(false);
  });

  test("HTTP errors expose status only, never the Authorization header", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new NetworkWatcherClient({ fetch, token: "leaky-token", maxRetries: 0 });
    const error = await client.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER).catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).toBe(
      `HTTP 403 for GET /subscriptions/${SUBSCRIPTION}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${WATCHER}`
    );
    expect(message.includes("leaky-token")).toBe(false);

    const server = createMcpServer(client);
    const result = await server.callTool("network_watchers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
    });
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
    expect(result.content[0]?.text.includes("leaky-token")).toBe(false);
  });
});
