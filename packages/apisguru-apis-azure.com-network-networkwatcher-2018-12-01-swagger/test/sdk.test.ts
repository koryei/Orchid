import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcher,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const WATCHER: NetworkWatcher = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
  location: "eastus",
  name: "nw1",
  properties: { provisioningState: "Succeeded" },
  tags: {},
  type: "Microsoft.Network/networkWatchers",
};

const WATCHER_LIST = { value: [WATCHER] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkWatcherClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new NetworkWatcherClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "sub" });
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = createClient({ fetch });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      networkWatcherName: "nw/1",
    });
    expect(result).toEqual(WATCHER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/nw%2F1"
    );
  });

  test("networkWatchersCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new NetworkWatcherClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { location: "eastus" },
    });
    expect(result).toEqual(WATCHER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkWatchersUpdateTags issues PATCH and networkWatchersDelete tolerates 204", async () => {
    const patch = mockFetch(() => json(WATCHER));
    const patchClient = new NetworkWatcherClient({ fetch: patch.fetch });
    await patchClient.networkWatchersUpdateTags({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { tags: { tag1: "value1" } },
    });
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const delClient = new NetworkWatcherClient({ fetch: del.fetch });
    await expect(
      delClient.networkWatchersDelete({ subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("action endpoints POST to their operation paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ access: "Allow", ruleName: "Rule1" }));
    const client = new NetworkWatcherClient({ fetch });
    const result = await client.networkWatchersVerifyIPFlow({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: {
        targetResourceId: "/vm/1",
        direction: "Inbound",
        protocol: "TCP",
        localPort: "80",
        remotePort: "443",
        localIPAddress: "10.0.0.4",
        remoteIPAddress: "12.11.12.14",
      },
    });
    expect(result.access).toBe("Allow");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/ipFlowVerify"
    );
  });

  test("connection monitor lifecycle paths are correct", async () => {
    const { fetch, calls } = mockFetch(() => json({ states: [] }));
    const client = new NetworkWatcherClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
    };
    await client.connectionMonitorsQuery(params);
    await client.connectionMonitorsStart(params);
    await client.connectionMonitorsStop(params);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1/query",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1/start",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1/stop",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("packet capture endpoints target packetCaptures paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ packetCaptureStatus: "Stopped" }));
    const client = new NetworkWatcherClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    };
    const status = await client.packetCapturesGetStatus(params);
    expect(status.packetCaptureStatus).toBe("Stopped");
    await client.packetCapturesStop(params);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1/stop"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkWatchersListAll({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    expect(() =>
      new NetworkWatcherClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/x")
    ).toThrow("Unsupported protocol");
    const client = new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.networkWatchersGet({ subscriptionId: "", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).toThrow("Missing required path parameter");
    const crlfClient = new NetworkWatcherClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    return expect(crlfClient.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkWatcherClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const tools = createMcpTools(new NetworkWatcherClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("network_watchers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_watchers_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_watchers_create_or_update forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const ok = await server.callTool("network_watchers_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { location: "eastus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });

  test("packet_captures_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new NetworkWatcherClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "packet_captures_delete");
    if (!tool) {
      throw new Error("packet_captures_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("network_watchers_get_topology rejects a malformed body", async () => {
    const tools = createMcpTools(new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get_topology");
    if (!tool) {
      throw new Error("network_watchers_get_topology tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { targetSubnet: { id: 42 } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
