import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const WATCHER = "nw1";

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(31);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkWatcherClient", () => {
  test("networkWatchersListAll targets the management host with api-version and bearer auth", async () => {
    const payload = { value: [{ name: WATCHER, location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkWatcherClient({ fetch, token: "secret-token" });
    const result = await client.networkWatchersListAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkWatchers`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("networkWatchersGet encodes path segments in order", async () => {
    const watcher = { name: WATCHER, id: "id-1" };
    const { fetch, calls } = mockFetch(() => json(watcher));
    const client = createClient({ fetch });
    const result = await client.networkWatchersGet(RESOURCE_GROUP, WATCHER, SUBSCRIPTION);
    expect(result).toEqual(watcher);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers/${WATCHER}`
    );
  });

  test("networkWatchersUpdateTags sends a PATCH body and delete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: WATCHER, tags: { tag1: "value1" } }) : new Response(null, { status: 204 })
    );
    const client = new NetworkWatcherClient({ fetch });
    const updated = await client.networkWatchersUpdateTags(RESOURCE_GROUP, WATCHER, SUBSCRIPTION, {
      tags: { tag1: "value1" },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });

    await expect(client.networkWatchersDelete(RESOURCE_GROUP, WATCHER, SUBSCRIPTION)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("action operations post their body to the long-running endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextHopType: "VnetLocal" }));
    const client = new NetworkWatcherClient({ fetch });
    const result = await client.networkWatchersGetNextHop(RESOURCE_GROUP, WATCHER, SUBSCRIPTION, {
      targetResourceId: "vm-1",
      sourceIPAddress: "10.0.0.4",
      destinationIPAddress: "10.0.0.5",
    });
    expect(result).toEqual({ nextHopType: "VnetLocal" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/networkWatchers/nw1/nextHop")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      targetResourceId: "vm-1",
      sourceIPAddress: "10.0.0.4",
      destinationIPAddress: "10.0.0.5",
    });
  });

  test("packet capture operations build the nested path and query status", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "pc1" }, 201) : json({ packetCaptureStatus: "Stopped" })
    );
    const client = new NetworkWatcherClient({ fetch });
    const created = await client.packetCapturesCreate(RESOURCE_GROUP, WATCHER, "pc1", SUBSCRIPTION, {
      properties: { target: "vm-1" },
    });
    expect(created).toEqual({ name: "pc1" });
    const status = await client.packetCapturesGetStatus(RESOURCE_GROUP, WATCHER, "pc1", SUBSCRIPTION);
    expect(status).toEqual({ packetCaptureStatus: "Stopped" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers/${WATCHER}/packetCaptures/pc1/queryStatus`
    );
  });

  test("retries 429 honouring Retry-After then surfaces ApiError when 503 persists", async () => {
    const flowLog = { targetResourceId: "nsg1", properties: { enabled: true } };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(flowLog)
    );
    const client = new NetworkWatcherClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkWatchersGetFlowLogStatus(RESOURCE_GROUP, WATCHER, SUBSCRIPTION, { targetResourceId: "nsg1" })
    ).resolves.toEqual(flowLog);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkWatcherClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .networkWatchersGetTopology(RESOURCE_GROUP, WATCHER, SUBSCRIPTION, {})
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.networkWatchersGet("..", WATCHER, SUBSCRIPTION)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkWatcherClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.networkWatchersListAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkWatcherClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlf = new NetworkWatcherClient({ token: "bad\r\nInjected: 1", fetch: mockFetch(() => json({})).fetch });
    await expect(crlf.networkWatchersListAll(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: WATCHER }));
    const tools = createMcpTools(new NetworkWatcherClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const missing = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(missing.isError).toBe(true);
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"nw1\"}");
  });

  test("packet_captures_create forwards the parsed body and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "pc1" }, 201) : json({ message: "forbidden" }, 403)
    );
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const created = await server.callTool("packet_captures_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
      packetCaptureName: "pc1",
      body: { properties: { target: "vm-1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { target: "vm-1" } });

    const failure = await server.callTool("packet_captures_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
      packetCaptureName: "pc1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
