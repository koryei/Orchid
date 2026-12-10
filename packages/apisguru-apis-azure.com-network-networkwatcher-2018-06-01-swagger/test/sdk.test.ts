import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify"
    );
    expect(
      keys.filter((key) =>
        key.endsWith(
          "/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
        )
      )
    ).toEqual([
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersListAll({ subscriptionId: "sub" });
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkWatchersGet encodes path params and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = createClient({ fetch });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      networkWatcherName: "nw/1",
      apiVersion: "2019-01-01",
    });
    expect(result).toEqual(WATCHER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/nw%2F1"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("networkWatchersCreateOrUpdate sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { location: "eastus" }
    );
    expect(result.name).toBe("nw1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkWatchersUpdateTags issues PATCH and networkWatchersDelete tolerates 204", async () => {
    const patch = mockFetch(() => json(WATCHER));
    const patchClient = new OrchidClient({ fetch: patch.fetch });
    await patchClient.networkWatchersUpdateTags(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { tags: { env: "test" } }
    );
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const delClient = new OrchidClient({ fetch: del.fetch });
    const deleted = await delClient.networkWatchersDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(deleted).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("action endpoints post to their sub-paths", async () => {
    const payload = { access: "Allow", ruleName: "Rule1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersVerifyIpFlow(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      {
        targetResourceId: "/vm/1",
        direction: "Inbound",
        protocol: "TCP",
        localPort: "80",
        remotePort: "443",
        localIPAddress: "10.0.0.4",
        remoteIPAddress: "10.0.0.5",
      }
    );
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/ipFlowVerify"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ direction: "Inbound", localPort: "80" });
  });

  test("connection monitor and packet capture paths interpolate every segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.connectionMonitorsQuery({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
    });
    await client.packetCapturesStop({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1/query",
      "POST /subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1/stop",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.packetCapturesList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors and rejects malformed JSON", async () => {
    const bad = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const badClient = new OrchidClient({ fetch: bad.fetch, maxRetries: 3 });
    await expect(badClient.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(bad.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const malformedClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(malformedClient.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.Network/networkWatchers")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(() =>
      client.networkWatchersList({ subscriptionId: "", resourceGroupName: "rg1" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.networkWatchersListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/networkWatchers"
    );
  });

  test("network_watchers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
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

  test("network_watchers_create_or_update serializes the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_watchers_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { location: "eastus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(WATCHER));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });

  test("packet_captures_get_status handler posts and serializes the status", async () => {
    const status = {
      captureStartTime: "2016-09-07T12:35:24Z",
      id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1",
      name: "pc1",
      packetCaptureError: [],
      packetCaptureStatus: "Stopped",
      stopReason: "TimeExceeded",
    };
    const { fetch, calls } = mockFetch(() => json(status));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "packet_captures_get_status");
    if (!tool) {
      throw new Error("packet_captures_get_status tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(status));
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1/queryStatus"
    );
  });

  test("connection_monitors_delete handler serializes an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "connection_monitors_delete");
    if (!tool) {
      throw new Error("connection_monitors_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
