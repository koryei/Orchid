import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcher,
  type NetworkWatcherListResult,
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
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
  location: "eastus",
  name: "nw1",
  properties: { provisioningState: "Succeeded" },
  tags: {},
  type: "Microsoft.Network/networkWatchers",
};

const WATCHERS: NetworkWatcherListResult = { value: [WATCHER] };

const NEXT_HOP = { nextHopType: "VnetLocal", nextHopIpAddress: "10.0.0.1" };

describe("SDK endpoint manifest", () => {
  test("covers 100% of the 30 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(30);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers")).toBe(
      true
    );
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query"
      )
    ).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll targets the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHERS));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "subid" });
    expect(result).toEqual(WATCHERS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      networkWatcherName: "nw 1",
    });
    expect(result).toEqual(WATCHER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/networkWatchers/nw%201"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkWatchersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersCreateOrUpdate(
      { subscriptionId: "s", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { location: "eastus", tags: { env: "test" } }
    );
    expect(result.name).toBe("nw1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("networkWatchersGetNextHop posts the body to the nextHop action", async () => {
    const { fetch, calls } = mockFetch(() => json(NEXT_HOP));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersGetNextHop(
      { subscriptionId: "s", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { targetResourceId: "vm1", sourceIPAddress: "10.0.0.4", destinationIPAddress: "10.0.0.5" }
    );
    expect(result).toEqual(NEXT_HOP);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/networkWatchers/nw1/nextHop")).toBe(true);
  });

  test("packetCapturesGetStatus posts to queryStatus and parses the payload", async () => {
    const payload = { name: "pc1", packetCaptureStatus: "Stopped" };
    const { fetch, calls } = mockFetch(() => json(payload, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.packetCapturesGetStatus({
      subscriptionId: "s",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/packetCaptures/pc1/queryStatus")).toBe(true);
  });

  test("connectionMonitorsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionMonitorsDelete({
      subscriptionId: "s",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NEXT_HOP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkWatchersGetNextHop(
        { subscriptionId: "s", resourceGroupName: "rg1", networkWatcherName: "nw1" },
        { targetResourceId: "vm1", sourceIPAddress: "10.0.0.4", destinationIPAddress: "10.0.0.5" }
      )
    ).resolves.toEqual(NEXT_HOP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors and rejects malformed JSON", async () => {
    const bad = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch: bad.fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(bad.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.networkWatchersListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/networkWatchers")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() =>
      httpClient.networkWatchersGet({ subscriptionId: "", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).toThrow("Missing required path parameter");
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(WATCHERS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.networkWatchersListAll({ subscriptionId: "s" })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.networkWatchersListAll({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHERS));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures for watcher actions", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get_next_hop", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_watchers_get_next_hop", {
      subscriptionId: "s",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: {
        targetResourceId: "vm1",
        sourceIPAddress: "10.0.0.4",
        destinationIPAddress: "10.0.0.5",
      },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("serializes successful data, handles unknown tools and lists every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NEXT_HOP)).fetch }));
    const ok = await server.callTool("network_watchers_get_next_hop", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: {
        targetResourceId: "vm1",
        sourceIPAddress: "10.0.0.4",
        destinationIPAddress: "10.0.0.5",
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(NEXT_HOP));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });

  test("deletes a packet capture and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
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
});
