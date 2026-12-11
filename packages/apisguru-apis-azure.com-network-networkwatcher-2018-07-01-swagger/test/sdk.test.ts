import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { ENDPOINTS, ROUTES, pathParams, splitRoute } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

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

const SUB = "subid";
const RG = "rg1";
const NW = "nw1";
const WATCHERS = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}`;

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(31);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers")).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start"
      )
    ).toBe(true);
  });

  test("route table rows are the single source of the manifest", () => {
    expect(ROUTES).toHaveLength(ENDPOINTS.length);
    expect(splitRoute(ROUTES[0] ?? "")).toEqual({ method: "GET", path: ENDPOINTS[0]?.path ?? "" });
    expect(pathParams("{a}/x/{b}/{a}")).toEqual(["a", "b"]);
    expect(toolName("NetworkWatchers_GetVMSecurityRules")).toBe("network_watchers_get_vm_security_rules");
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkWatchers builds the subscription URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "x", name: NW }] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.call<{ value?: { name?: string }[] }>("NetworkWatchers_ListAll", [SUB]);
    expect(result.value?.[0]?.name).toBe(NW);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkWatchers`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getNetworkWatcher encodes path parameters and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW, properties: { provisioningState: "Succeeded" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/azure/" });
    const watcher = await client.call<{ properties?: { provisioningState?: string } }>(
      "NetworkWatchers_Get",
      [SUB, "rg 1", NW],
      { apiVersion: "2019-01-01" }
    );
    expect(watcher.properties?.provisioningState).toBe("Succeeded");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/azure/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/${NW}`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("createOrUpdateNetworkWatcher sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.call<{ name?: string }>("NetworkWatchers_CreateOrUpdate", [SUB, RG, NW, { location: "eastus" }]);
    expect(created.name).toBe(NW);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("updateNetworkWatcherTags uses PATCH and returns the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.call<{ tags?: Record<string, string> }>("NetworkWatchers_UpdateTags", [
      SUB,
      RG,
      NW,
      { tags: { tag1: "value1" } },
    ]);
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkWatcher resolves with no content on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("NetworkWatchers_Delete", [SUB, RG, NW])).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkConnectivity posts the body to the connectivityCheck action", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionStatus: "Connected", probesSent: 100 }));
    const client = new OrchidClient({ fetch });
    const info = await client.call<{ connectionStatus?: string }>("NetworkWatchers_CheckConnectivity", [
      SUB,
      RG,
      NW,
      { source: { resourceId: "a" }, destination: { address: "b" } },
    ]);
    expect(info.connectionStatus).toBe("Connected");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/connectivityCheck")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
  });

  test("connection monitor lifecycle hits query, start and stop paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/query") ? json({ sourceStatus: "Active", states: [] }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const queried = await client.call<{ sourceStatus?: string }>("ConnectionMonitors_Query", [SUB, RG, NW, "cm1"]);
    expect(queried.sourceStatus).toBe("Active");
    await client.call("ConnectionMonitors_Start", [SUB, RG, NW, "cm1"]);
    await client.call("ConnectionMonitors_Stop", [SUB, RG, NW, "cm1"]);
    expect(calls.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual(["query", "start", "stop"]);
  });

  test("packet capture create sends body and getStatus parses status payload", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/queryStatus")
        ? json({ packetCaptureStatus: "Stopped", stopReason: "TimeExceeded" })
        : json({ name: "pc1" }, 201)
    );
    const client = new OrchidClient({ fetch });
    const created = await client.call<{ name?: string }>("PacketCaptures_Create", [
      SUB,
      RG,
      NW,
      "pc1",
      { properties: { target: "vm1" } },
    ]);
    expect(created.name).toBe("pc1");
    const status = await client.call<{ packetCaptureStatus?: string }>("PacketCaptures_GetStatus", [SUB, RG, NW, "pc1"]);
    expect(status.packetCaptureStatus).toBe("Stopped");
    expect(calls).toHaveLength(2);
  });

  test("invoke dispatches by route row", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.invoke("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers", [
      SUB,
      RG,
    ]);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers`
    );
  });

  test("unknown operation ids are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Nope_Missing", [])).rejects.toThrow("Unknown operation");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("NetworkWatchers_List", [SUB, RG])).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("PacketCaptures_List", [SUB, RG, NW]).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("NetworkWatchers_GetTopology", [SUB, RG, NW, {}])).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("NetworkWatchers_ListAll", [SUB])).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("NetworkWatchers_ListAll", [SUB], { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const scoped = new OrchidClient({ fetch });
    await expect(scoped.call("NetworkWatchers_Get", [SUB, RG, ""])).rejects.toThrow("Missing path parameter");
  });

  test("path values are percent-encoded and typed as strings", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }));
    const client = new OrchidClient({ fetch });
    await client.call("NetworkWatchers_Get", [SUB, RG, "a b/c".replace("/", "")]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/a%20bc")).toBe(true);
    expect(WATCHERS).toContain("/networkWatchers/nw1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schemas are generated from the path template", () => {
    const single = MCP_TOOLS.find((tool) => tool.operationId === "NetworkWatchers_ListAll");
    expect(single?.inputSchema.safeParse({ subscriptionId: SUB }).success).toBe(true);
    const watcher = MCP_TOOLS.find((tool) => tool.operationId === "NetworkWatchers_Get");
    expect(watcher?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG }).success).toBe(false);
    expect(watcher?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW }).success).toBe(
      true
    );
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: NW, location: "eastus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"nw1","location":"eastus"}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_list", { subscriptionId: SUB, resourceGroupName: RG });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete tool returns an ok acknowledgement for empty responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("connection_monitors_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      connectionMonitorName: "cm1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
