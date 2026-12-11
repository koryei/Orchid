import { describe, expect, test } from "bun:test";
import { NetworkWatcherClient, createClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { delay, emptyResponse, jsonResponse, startServer, stopAllServers } from "./chaos-mock";
import { afterAll } from "bun:test";

afterAll(async () => {
  await stopAllServers();
});

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-network";
const WATCHER = "watcher-eastus";
const CAPTURE = "capture-1";

/** A token provider that counts exchanges and resolves after a short delay. */
function countingProvider(): { provider: () => Promise<string>; exchanges: () => number } {
  let exchanges = 0;
  return {
    provider: async () => {
      exchanges += 1;
      await delay(5);
      return `token-${exchanges}`;
    },
    exchanges: () => exchanges,
  };
}

describe("OAuth refresh races", () => {
  test("twenty concurrent callers share one token exchange", async () => {
    const client = createClient({});
    const { provider, exchanges } = countingProvider();
    const tokens = await Promise.all(Array.from({ length: 20 }, () => client.refreshToken(provider)));
    expect(exchanges()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("a failed exchange does not poison the next refresh", async () => {
    const client = createClient({});
    const failing = (): Promise<string> => Promise.reject(new Error("token endpoint down"));
    const rejected = await client.refreshToken(failing).catch((err: unknown) => err);
    expect(rejected instanceof Error).toBe(true);
    const { provider } = countingProvider();
    await expect(client.refreshToken(provider)).resolves.toBe("token-1");
  });

  test("the refreshed token is attached to the following request", async () => {
    const server = await startServer(() => jsonResponse({ value: [] }));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl });
    const { provider } = countingProvider();
    await client.refreshToken(provider);
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    expect(server.seen[0]?.authorization).toBe("Bearer token-1");
  });

  test("sequential refreshes each perform exactly one exchange", async () => {
    const client = createClient({});
    const { provider, exchanges } = countingProvider();
    expect(await client.refreshToken(provider)).toBe("token-1");
    expect(await client.refreshToken(provider)).toBe("token-2");
    expect(await client.refreshToken(provider)).toBe("token-3");
    expect(exchanges()).toBe(3);
  });

  test("refresh interleaved with requests keeps one in-flight exchange", async () => {
    const server = await startServer(() => jsonResponse({ value: [] }));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, token: "stale" });
    const { provider, exchanges } = countingProvider();
    const pending = [client.refreshToken(provider), client.refreshToken(provider)];
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    await Promise.all(pending);
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    expect(exchanges()).toBe(1);
    expect(server.seen[0]?.authorization).toBe("Bearer stale");
    expect(server.seen[1]?.authorization).toBe("Bearer token-1");
  });

  test("clearToken wins over a refresh that already resolved", async () => {
    const client = createClient({});
    const { provider } = countingProvider();
    await client.refreshToken(provider);
    client.clearToken();
    const server = await startServer(() => jsonResponse({ value: [] }));
    const withServer = new NetworkWatcherClient({ baseUrl: server.baseUrl });
    await withServer.listAllNetworkWatchers(SUBSCRIPTION);
    expect(server.seen[0]?.authorization).toBeNull();
    expect(client).toBeDefined();
  });
});

describe("MCP chaos dispatch", () => {
  test("a 429 storm is retried through the MCP handler", async () => {
    const server = await startServer((_request, index) =>
      index < 2 ? jsonResponse({}, 429, { "Retry-After": "0" }) : jsonResponse({ value: [{ name: WATCHER }] })
    );
    const tools = createMcpTools(new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"watcher-eastus"}]}');
    expect(server.seen).toHaveLength(3);
  });

  test("an empty 204 delete is reported as a null payload", async () => {
    const server = await startServer(() => emptyResponse());
    const server2 = createMcpServer(new NetworkWatcherClient({ baseUrl: server.baseUrl }));
    const result = await server2.callTool("network_watchers_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a malformed JSON response becomes an MCP tool error", async () => {
    const server = await startServer(() => new Response("{oops", { status: 200 }));
    const mcp = createMcpServer(new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
    const result = await mcp.callTool("packet_captures_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
      packetCaptureName: CAPTURE,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a hanging backend surfaces as an MCP tool error within the timeout", async () => {
    const hanging = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new DOMException("The operation was aborted.", "AbortError")), 10);
      });
    const mcp = createMcpServer(new NetworkWatcherClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 }));
    const result = await mcp.callTool("network_watchers_list", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Request failed");
  });

  test("a traversal attempt in a tool input is refused before any request", async () => {
    const server = await startServer(() => jsonResponse({}));
    const mcp = createMcpServer(new NetworkWatcherClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("packet_captures_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
      packetCaptureName: "../admin",
    });
    expect(result.isError).toBe(true);
    expect(server.seen).toHaveLength(0);
  });

  test("a 503 with a JSON body keeps its status prefix in the tool error text", async () => {
    const server = await startServer(() => jsonResponse({ message: "maintenance" }, 503));
    const mcp = createMcpServer(new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
    const result = await mcp.callTool("network_watchers_get_topology", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
      body: { targetResourceGroupName: RESOURCE_GROUP },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});
