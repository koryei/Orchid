import { describe, expect, test } from "bun:test";
import {
  API_PATHS,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcher,
  type TroubleshootingResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
  location: "eastus",
  name: "nw1",
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/networkWatchers",
};

const TROUBLESHOOTING_RESULT: TroubleshootingResult = {
  code: "UnHealthy",
  startTime: "2017-01-12T00:19:47.0442834Z",
  endTime: "2017-01-12T00:20:09.914Z",
  results: [
    {
      id: "000000",
      reasonType: "VipUnResponsive",
      summary: "We are sorry, your VPN gateway is unreachable from the Internet",
      recommendedActions: [{ actionText: "Verify", actionUriText: "Verify" }],
    },
  ],
};

const WATCHER_PATH_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
};

const OPERATION_COUNT = 30;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_COUNT);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [WATCHER] }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkWatchers");
    expect(call?.url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      networkWatcherName: "nw 1",
    });
    expect(result.name).toBe("nw1");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/networkWatchers/nw%201"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkWatchersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersCreateOrUpdate(WATCHER_PATH_PARAMS, {
      location: "eastus",
      tags: { env: "test" },
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("networkWatchersUpdateTags issues PATCH on the watcher path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...WATCHER, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersUpdateTags(WATCHER_PATH_PARAMS, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("networkWatchersGetTroubleshooting posts the parameters body", async () => {
    const { fetch, calls } = mockFetch(() => json(TROUBLESHOOTING_RESULT));
    const client = new OrchidClient({ fetch });
    const body = {
      targetResourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1",
      properties: { storageId: "st1", storagePath: "https://example.test/blob" },
    };
    const result = await client.networkWatchersGetTroubleshooting(WATCHER_PATH_PARAMS, body);
    expect(result.code).toBe("UnHealthy");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/troubleshoot"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("connectionMonitorsQuery targets the nested query operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ states: [{ connectionState: "Reachable" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionMonitorsQuery({
      ...WATCHER_PATH_PARAMS,
      connectionMonitorName: "cm1",
    });
    expect(result.states?.[0]?.connectionState).toBe("Reachable");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1/query"
    );
  });

  test("packetCapturesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.packetCapturesDelete({ ...WATCHER_PATH_PARAMS, packetCaptureName: "pc1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersGet(WATCHER_PATH_PARAMS)).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(calls).toHaveLength(2);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.connectionMonitorsGet({ ...WATCHER_PATH_PARAMS, connectionMonitorName: "cm1" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.packetCapturesList(WATCHER_PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks non-http protocols and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(API_PATHS.watcher)).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/subscriptions")
    ).toThrow("URL origin mismatch");
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("https://evil.test/subscriptions")
    ).toThrow("URL origin mismatch");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(WATCHER)).fetch });
    await expect(
      client.networkWatchersGet({ ...WATCHER_PATH_PARAMS, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
    expect(() => client.buildUrl(API_PATHS.watcher)).not.toThrow();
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
      client.networkWatchersListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_COUNT);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    expect(keys).toContain(`POST ${API_PATHS.topology}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WATCHER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler(WATCHER_PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER));
  });

  test("network_watchers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_watchers_get", WATCHER_PATH_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("body-carrying tools reject incomplete bodies and succeed when valid", async () => {
    const { fetch, calls } = mockFetch(() => json(TROUBLESHOOTING_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get_troubleshooting", {
      ...WATCHER_PATH_PARAMS,
      body: { targetResourceId: "id" },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("network_watchers_get_troubleshooting", {
      ...WATCHER_PATH_PARAMS,
      body: { targetResourceId: "id", properties: { storageId: "st1", storagePath: "path" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(TROUBLESHOOTING_RESULT));
    expect(calls[0]?.method).toBe("POST");
  });

  test("packet_captures_stop serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("packet_captures_stop", {
      ...WATCHER_PATH_PARAMS,
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATION_COUNT);
  });
});
