import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const watcherParams = { subscriptionId: "sub1", resourceGroupName: "rg1", networkWatcherName: "nw1" };
const captureParams = { ...watcherParams, packetCaptureName: "pc1" };

describe("SDK endpoint manifest", () => {
  test("covers all 24 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNetworkWatchers builds the Azure URL with api-version and auth header", async () => {
    const payload = { value: [{ name: "nw1", location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listNetworkWatchers({ subscriptionId: "sub1", resourceGroupName: "rg1" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getNetworkWatcher percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nw1" }));
    const client = createClient({ fetch });
    await client.getNetworkWatcher({ subscriptionId: "sub/1", resourceGroupName: "rg 1", networkWatcherName: "nw#1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/");
    expect(url.pathname).toContain("/resourceGroups/rg%201/");
    expect(url.pathname.endsWith("/networkWatchers/nw%231")).toBe(true);
  });

  test("createOrUpdateNetworkWatcher PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nw1" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateNetworkWatcher(watcherParams, { location: "eastus", tags: { a: "b" } });
    expect(result).toEqual({ name: "nw1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { a: "b" } });
  });

  test("updateNetworkWatcherTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nw1", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateNetworkWatcherTags(watcherParams, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteNetworkWatcher resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteNetworkWatcher(watcherParams)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getTopology posts the topology parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "topology-id", resources: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getTopology(watcherParams, { targetResourceGroupName: "rg1" });
    expect(result).toEqual({ id: "topology-id", resources: [] });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/topology")).toBe(true);
  });

  test("createPacketCapture follows a 202 long-running operation via Location header", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ name: "pc1" }, 202, {
          Location: "https://management.azure.com/operations/op1?api-version=2019-06-01",
        });
      }
      return json({ name: "pc1", properties: { provisioningState: "Succeeded" } });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.createPacketCapture(captureParams, { properties: { target: "vm1" } });
    expect(result.name).toBe("pc1");
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/operations/op1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPacketCaptures(watcherParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPacketCapture(captureParams).catch((err: unknown) => err);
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
    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getNetworkWatcher(watcherParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getNetworkWatcher(watcherParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getNetworkWatcher({ subscriptionId: "sub1", resourceGroupName: "", networkWatcherName: "nw1" })
    ).rejects.toThrow("Missing path parameter: resourceGroupName");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.getNetworkWatcher(watcherParams)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(toolKeys).size).toBe(24);
    expect([...toolKeys].sort()).toEqual([...sdkKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nw1", location: "eastus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler(watcherParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "nw1", location: "eastus" }));
    expect(calls).toHaveLength(1);
  });

  test("packet_captures_create forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "pc1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("packet_captures_create", {
      ...captureParams,
      body: { properties: { target: "vm1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { target: "vm1" } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: "sub1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_get", watcherParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(24);
    expect(server.tools).toHaveLength(24);
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
