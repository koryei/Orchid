import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Json,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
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

const WATCHER: Json = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
  location: "eastus",
  name: "nw1",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/networkWatchers",
};

const WATCHER_PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const payload = { value: [WATCHER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      networkWatcherName: "nw/1",
    });
    expect(result).toEqual(WATCHER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/nw%2F1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkWatchersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new OrchidClient({ fetch });
    const body: Json = { location: "eastus", properties: {} };
    const result = await client.networkWatchersCreateOrUpdate(WATCHER_PARAMS, body);
    expect(result).toEqual(WATCHER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("networkWatchersUpdateTags issues PATCH and networkWatchersDelete tolerates 204", async () => {
    const tags: Json = { tags: { tag1: "value1" } };
    const patched: Json = { ...WATCHER, tags: { tag1: "value1" } };
    const first = mockFetch(() => json(patched));
    const client = new OrchidClient({ fetch: first.fetch });
    await expect(client.networkWatchersUpdateTags(WATCHER_PARAMS, tags)).resolves.toEqual(patched);
    expect(first.calls[0]?.method).toBe("PATCH");

    const second = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: second.fetch });
    await expect(deleting.networkWatchersDelete(WATCHER_PARAMS)).resolves.toBeUndefined();
    expect(second.calls[0]?.method).toBe("DELETE");
  });

  test("connection monitor lifecycle uses the monitor path segments", async () => {
    const monitor: Json = {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1",
      name: "cm1",
    };
    const { fetch, calls } = mockFetch(() => json(monitor));
    const client = new OrchidClient({ fetch });
    const params = { ...WATCHER_PARAMS, connectionMonitorName: "cm1" };
    await client.connectionMonitorsGet(params);
    await client.connectionMonitorsQuery(params);
    await client.connectionMonitorsStart(params);
    await client.connectionMonitorsStop(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1"
    );
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/query")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/start")).toBe(true);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/stop")).toBe(true);
  });

  test("packet capture create posts the body and delete returns undefined", async () => {
    const created: Json = { name: "pc1", properties: { provisioningState: "Updating" } };
    const first = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch: first.fetch });
    const params = { ...WATCHER_PARAMS, packetCaptureName: "pc1" };
    await expect(client.packetCapturesCreate(params, { properties: { target: "/vm1" } })).resolves.toEqual(created);
    expect(first.calls[0]?.method).toBe("PUT");
    const second = mockFetch(() => new Response(null, { status: 204 }));
    await expect(new OrchidClient({ fetch: second.fetch }).packetCapturesDelete(params)).resolves.toBeUndefined();
  });

  test("post diagnostic operations forward the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ access: "Allow", ruleName: "Rule1" }));
    const client = new OrchidClient({ fetch });
    const body: Json = { targetResourceId: "/vm1", direction: "Inbound" };
    const result = await client.networkWatchersVerifyIPFlow(WATCHER_PARAMS, body);
    expect(result).toEqual({ access: "Allow", ruleName: "Rule1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/ipFlowVerify")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow("Unsupported protocol");
    expect(() =>
      client.networkWatchersGet({ subscriptionId: "", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).toThrow("Missing required path parameter");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, accessToken: "bad\r\nvalue" });
    await expect(injected.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(31);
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
    const result = await tool.handler(WATCHER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_watchers_get", WATCHER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update tool forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_create_or_update", {
      ...WATCHER_PARAMS,
      body: { location: "eastus", properties: {} },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ location: "eastus", properties: {} });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });

  test("packet capture delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "packet_captures_delete");
    if (!tool) {
      throw new Error("packet_captures_delete tool missing");
    }
    const result = await tool.handler({ ...WATCHER_PARAMS, packetCaptureName: "pc1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
