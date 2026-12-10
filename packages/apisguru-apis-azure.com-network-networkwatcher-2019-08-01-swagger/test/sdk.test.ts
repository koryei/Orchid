import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type VerificationIPFlowResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const WATCHER_LIST: NetworkWatcherListResult = { value: [WATCHER] };

const WATCHER_PATH =
  "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "sub" });
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersList encodes resource group path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = createClient({ fetch });
    await client.networkWatchersList({ subscriptionId: "sub", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("networkWatchersGet sends the bearer token and interpolates every param", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      apiVersion: "2019-08-01",
    });
    expect(result).toEqual(WATCHER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(WATCHER_PATH);
  });

  test("networkWatchersUpdateTags issues PATCH with a JSON body", async () => {
    const tagged: NetworkWatcher = { ...WATCHER, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersUpdateTags({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("networkWatchersVerifyIPFlow posts the body to the ipFlowVerify action path", async () => {
    const payload: VerificationIPFlowResult = { access: "Allow", ruleName: "Rule1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersVerifyIPFlow({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: {
        targetResourceId: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1",
        direction: "Inbound",
        protocol: "TCP",
        localPort: "80",
        remotePort: "443",
        localIPAddress: "10.0.0.4",
        remoteIPAddress: "10.0.0.5",
      },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/ipFlowVerify`);
  });

  test("packetCapturesCreate issues PUT and returns the session", async () => {
    const session = {
      name: "pc1",
      id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1",
      properties: {
        target: "/vm1",
        storageLocation: { filePath: "/var/captures/pc1.cap" },
        provisioningState: "Updating",
      },
    };
    const { fetch, calls } = mockFetch(() => json(session, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.packetCapturesCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
      body: { properties: { target: "/vm1", storageLocation: { filePath: "/var/captures/pc1.cap" } } },
    });
    expect(result.name).toBe("pc1");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/packetCaptures/pc1`);
  });

  test("packetCapturesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.packetCapturesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.networkWatchersList({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.packetCapturesList({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkWatcherName: "nw1",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/networkWatchers")).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "", networkWatcherName: "nw1" })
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
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list");
    if (!tool) {
      throw new Error("network_watchers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("packet_captures_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("packet_captures_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("packet_captures_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_watchers_get_next_hop returns serialized data and unknown tools error", async () => {
    const payload = { nextHopType: "VnetLocal", nextHopIpAddress: "10.0.0.1" };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("network_watchers_get_next_hop", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { targetResourceId: "/vm1", sourceIPAddress: "10.0.0.4", destinationIPAddress: "10.0.0.5" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });

  test("packet_captures_stop handler stops the session and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "packet_captures_stop");
    if (!tool) {
      throw new Error("packet_captures_stop tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("network_watchers_get_topology rejects an invalid body", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_get_topology", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { targetResourceGroupName: 5 },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
