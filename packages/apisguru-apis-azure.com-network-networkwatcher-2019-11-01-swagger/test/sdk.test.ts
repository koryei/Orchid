import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

function json(bodyValue: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(bodyValue), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "subid";
const RG = "rg1";
const NW = "nw1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(36);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("NetworkWatchers_ListAll");
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription scope with api-version", async () => {
    const payload = { value: [{ name: NW, location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.networkWatchersListAll({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkWatchers`);
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet expands path parameters and supports apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }));
    const client = createClient({ fetch });
    await client.networkWatchersGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("networkWatchersCreateOrUpdate sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW },
      { location: "eastus", tags: { env: "test" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("networkWatchersUpdateTags uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersUpdateTags(
      { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW },
      { tags: { tag1: "value1" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("connectionMonitorsQuery posts to the query sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ sourceStatus: "Active", states: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionMonitorsQuery({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      connectionMonitorName: "cm1",
    });
    expect(result).toEqual({ sourceStatus: "Active", states: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/connectionMonitors/cm1/query")).toBe(true);
  });

  test("networkWatchersCheckConnectivity forwards the request body", async () => {
    const body = { source: { resourceId: "/vm1" }, destination: { address: "bing.com", port: 80 } };
    const { fetch, calls } = mockFetch(() => json({ connectionStatus: "Connected" }));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersCheckConnectivity(
      { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW },
      body
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("flowLogsList decodes a pageable result", async () => {
    const payload = { value: [{ name: "flowLog1" }], nextLink: "https://example.test/next" };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.flowLogsList({ subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW })
    ).resolves.toEqual(payload);
  });

  test("packetCapturesGetStatus returns the capture status", async () => {
    const payload = { packetCaptureStatus: "Stopped", stopReason: "TimeExceeded" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.packetCapturesGetStatus({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: "pc1",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/packetCaptures/pc1/queryStatus")).toBe(true);
  });

  test("resolves void responses for accepted LRO operations", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.connectionMonitorsStart({
        subscriptionId: SUB,
        resourceGroupName: RG,
        networkWatcherName: NW,
        connectionMonitorName: "cm1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.packetCapturesList({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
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
      client.networkWatchersListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", { subscriptionId: SUB })).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {})).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(36);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(36);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"nw1\"}");
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("body tools forward the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_get_topology", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      body: { targetResourceGroupName: RG },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ targetResourceGroupName: RG });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
    expect(server.name).toBe("apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger");
  });
});
