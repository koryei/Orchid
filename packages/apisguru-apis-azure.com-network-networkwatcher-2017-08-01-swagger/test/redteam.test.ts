import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  serializeBody,
  type FetchLike,
  type NetworkWatcher,
  type NetworkWatcherParams,
  type PathValue,
  type QueryValue,
} from "../src/client";
import { MCP_LIMITS, createMcpServer, guardInput } from "../src/mcp";

const SUB_ID = "subid";
const RG = "rg1";
const WATCHER_NAME = "nw1";
const WATCHER_PARAMS: NetworkWatcherParams = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  networkWatcherName: WATCHER_NAME,
};
const WATCHER_PATHS: Record<string, PathValue> = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  networkWatcherName: WATCHER_NAME,
};
const WATCHER_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const SUB_PATH = "/subscriptions/{subscriptionId}";
const WATCHER: NetworkWatcher = { name: WATCHER_NAME, location: "eastus" };
const SECRET = "s3cr3t-bearer-value";

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): FetchLike {
  return async (input, init) => handler(new URL(input instanceof Request ? input.url : String(input)), init);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red team: SSRF and origin override", () => {
  test("rejects base URLs carrying embedded credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl(SUB_PATH, { subscriptionId: SUB_ID })).toThrow(
      "Credentials in base URL are not allowed"
    );
  });

  test("keeps every built URL on the configured origin despite hostile segments", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(WATCHER_PATH, WATCHER_PATHS);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    for (const hostile of ["//evil.example", "https://evil.example", "\\\\evil.example", "@evil.example/x"]) {
      expect(() =>
        client.buildUrl(WATCHER_PATH, { ...WATCHER_PATHS, networkWatcherName: hostile })
      ).toThrow("Unsafe path parameter");
    }
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("red team: path traversal", () => {
  test("rejects raw, encoded and backslash traversal in path parameters", () => {
    const client = new OrchidClient();
    const hostile = [
      "../other",
      "..%2fother",
      "%2e%2e%2fother",
      "%2E%2E/other",
      "..\\other",
      "a/b",
      "a%2fb",
      "a%00b",
      "a\r\nb",
    ];
    for (const value of hostile) {
      expect(() => client.buildUrl(SUB_PATH, { subscriptionId: value })).toThrow("Unsafe path parameter");
    }
    expect(client.buildUrl(SUB_PATH, { subscriptionId: "safe-1" }).pathname).toBe("/subscriptions/safe-1");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects pollution keys in path, query, MCP input and JSON responses", async () => {
    const client = new OrchidClient();
    const pollutedPath = JSON.parse('{"subscriptionId":"sub","__proto__":"evil"}') as Record<string, PathValue>;
    expect(() => client.buildUrl(SUB_PATH, pollutedPath)).toThrow("Prototype pollution");
    const pollutedQuery = JSON.parse('{"constructor":{"prototype":1}}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, pollutedQuery)).toThrow("Prototype pollution");

    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(WATCHER)) }));
    const mcpResult = await server.callTool(
      "network_watchers_list_all",
      JSON.parse('{"subscriptionId":"sub","__proto__":{}}')
    );
    expect(mcpResult.isError).toBe(true);
    expect(mcpResult.content[0]?.text).toContain("Prototype pollution");

    const poisoned = new OrchidClient({
      fetch: mockFetch(() => new Response('{"__proto__":{"polluted":true}}', { status: 200 })),
      maxRetries: 0,
    });
    await expect(poisoned.networkWatchersListAll(SUB_ID)).rejects.toThrow("Malformed JSON response");
    expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in header names, header values and bearer tokens", async () => {
    const fetchImpl = mockFetch(() => json(WATCHER));
    const badName = new OrchidClient({ fetch: fetchImpl, headers: { "X-Bad\r\nInjected": "v" }, maxRetries: 0 });
    await expect(badName.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("Invalid header name");

    const badValue = new OrchidClient({ fetch: fetchImpl, headers: { "X-Bad": "a\r\nSet-Cookie: x=1" }, maxRetries: 0 });
    await expect(badValue.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");

    const badToken = new OrchidClient({ fetch: fetchImpl, accessToken: "tok\r\nX-Injected: 1", maxRetries: 0 });
    await expect(badToken.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");

    const badQuery = new OrchidClient({ fetch: fetchImpl });
    expect(() => badQuery.buildUrl(WATCHER_PATH, WATCHER_PATHS, { apiVersion: "1\r\nX: y" })).toThrow(
      "Unsafe query parameter value"
    );
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("rejects deeply nested and oversized bodies before dispatch", async () => {
    let nested: Record<string, unknown> = { leaf: true };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { child: nested };
    }
    expect(() => serializeBody(nested)).toThrow("nesting deeper than");

    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(() => serializeBody(cyclic)).toThrow("Payload rejected");

    expect(() => serializeBody({ big: BigInt(1) })).toThrow("not JSON serializable");

    const huge = { location: "x".repeat(1_100_000) };
    let dispatched = 0;
    const client = new OrchidClient({
      fetch: mockFetch(() => {
        dispatched += 1;
        return json(WATCHER);
      }),
      maxRetries: 0,
    });
    await expect(
      client.networkWatchersCreateOrUpdate(WATCHER_PARAMS, huge as NetworkWatcher)
    ).rejects.toThrow("Payload rejected: larger than");
    expect(dispatched).toBe(0);
  });

  test("bounds MCP input depth, size and collection length", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(WATCHER)) }));
    let deep: Record<string, unknown> = { filePath: "/tmp/a.cap" };
    for (let depth = 0; depth < 60; depth += 1) {
      deep = { nested: deep };
    }
    const tooDeep = await server.callTool("packet_captures_create", {
      ...WATCHER_PARAMS,
      packetCaptureName: "pc1",
      body: { properties: { target: "/vm1", storageLocation: deep } },
    });
    expect(tooDeep.isError).toBe(true);
    expect(tooDeep.content[0]?.text).toContain("too large or too deeply nested");

    const tooLarge = await server.callTool("packet_captures_create", {
      ...WATCHER_PARAMS,
      packetCaptureName: "pc1",
      body: { properties: { target: "/vm1", storageLocation: { filePath: "y".repeat(MCP_LIMITS.inputBytes + 1) } } },
    });
    expect(tooLarge.isError).toBe(true);

    const tooManyFilters = await server.callTool("packet_captures_create", {
      ...WATCHER_PARAMS,
      packetCaptureName: "pc1",
      body: {
        properties: {
          target: "/vm1",
          storageLocation: {},
          filters: Array.from({ length: MCP_LIMITS.filters + 1 }, () => ({ protocol: "TCP" })),
        },
      },
    });
    expect(tooManyFilters.isError).toBe(true);

    expect(() => guardInput({ subscriptionId: SUB_ID })).not.toThrow();
  });

  test("validates pathological strings without catastrophic backtracking", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(WATCHER)) }));
    const started = performance.now();
    const hostile = [
      `${"a".repeat(50_000)}!`,
      `${"a-".repeat(25_000)}!`,
      `${"(".repeat(20_000)}`,
      `${"a.".repeat(25_000)}$`,
    ];
    for (const value of hostile) {
      const result = await server.callTool("network_watchers_list", {
        subscriptionId: SUB_ID,
        resourceGroupName: value,
      });
      expect(result.isError).toBe(true);
    }
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("redacts bearer tokens and credential query values from surfaced errors", async () => {
    const failing = new OrchidClient({
      fetch: mockFetch(() => new Response(`{"error":"invalid token Bearer ${SECRET}"}`, { status: 401 })),
      maxRetries: 0,
    });
    const httpError = await failing.networkWatchersGet(WATCHER_PARAMS).catch((error: unknown) => error);
    expect(httpError instanceof ApiError).toBe(true);
    expect((httpError as ApiError).message).not.toContain(SECRET);

    const networkFailure = new OrchidClient({
      fetch: async () => {
        throw new Error(`socket closed for https://management.azure.com/x?access_token=${SECRET}`);
      },
      maxRetries: 0,
    });
    const networkError = await networkFailure.networkWatchersGet(WATCHER_PARAMS).catch((error: unknown) => error);
    expect(networkError instanceof Error).toBe(true);
    expect((networkError as Error).message).not.toContain(SECRET);
    expect((networkError as Error).message).toContain("[REDACTED]");
    expect(redactSecrets(`Bearer ${SECRET}`)).toBe("Bearer [REDACTED]");

    const server = createMcpServer(failing);
    const toolResult = await server.callTool("network_watchers_get", WATCHER_PARAMS);
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text).not.toContain(SECRET);
  });

  test("single-flights concurrent OAuth token refreshes", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mockFetch(() => json(WATCHER)),
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.networkWatchersGet(WATCHER_PARAMS))
    );
    expect(results).toHaveLength(8);
    expect(refreshes).toBe(1);

    await client.networkWatchersGet(WATCHER_PARAMS);
    expect(refreshes).toBe(2);
  });
});
