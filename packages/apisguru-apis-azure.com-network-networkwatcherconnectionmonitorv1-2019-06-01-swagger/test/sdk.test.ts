import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors";
const MONITOR_TEMPLATE = `${TEMPLATE}/{connectionMonitorName}`;

const BASE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors";

const REF = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
  connectionMonitorName: "cm1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE}`,
      `DELETE ${MONITOR_TEMPLATE}`,
      `GET ${MONITOR_TEMPLATE}`,
      `PATCH ${MONITOR_TEMPLATE}`,
      `PUT ${MONITOR_TEMPLATE}`,
      `POST ${MONITOR_TEMPLATE}/query`,
      `POST ${MONITOR_TEMPLATE}/start`,
      `POST ${MONITOR_TEMPLATE}/stop`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("list builds the documented path with api-version and a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "cm1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", token: "tok" });
    const result = await client.listConnectionMonitors({ resourceGroupName: "rg1", networkWatcherName: "nw1" });
    expect(result.value?.[0]?.name).toBe("cm1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get resolves an async token provider and interpolates the monitor name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cm1", properties: { autoStart: true } }));
    const client = new OrchidClient({ fetch, token: async () => "async-token" });
    const monitor = await client.getConnectionMonitor(REF);
    expect(monitor.name).toBe("cm1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/cm1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("put serialises the body as JSON and sets Content-Type", async () => {
    const body = {
      location: "eastus",
      properties: {
        autoStart: true,
        source: { resourceId: "/subscriptions/subid/vm1", port: 0 },
        destination: { address: "bing.com", port: 80 },
        monitoringIntervalInSeconds: 60,
      },
      tags: { env: "test" },
    };
    const { fetch, calls } = mockFetch(() => json({ name: "cm1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.createOrUpdateConnectionMonitor(REF, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("patch sends tags and delete accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ tags: { a: "b" } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateConnectionMonitorTags(REF, { tags: { a: "b" } });
    expect(updated.tags).toEqual({ a: "b" });
    await expect(client.deleteConnectionMonitor(REF)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("query, start and stop use POST on their sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ sourceStatus: "Active", states: [] }) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const query = await client.queryConnectionMonitor(REF);
    expect(query.sourceStatus).toBe("Active");
    await client.startConnectionMonitor(REF);
    await client.stopConnectionMonitor(REF);
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname.replace(BASE, "")}`)).toEqual([
      "POST /cm1/query",
      "POST /cm1/start",
      "POST /cm1/stop",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "Throttled" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listConnectionMonitors({ resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the Azure error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getConnectionMonitor(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getConnectionMonitor(REF)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getConnectionMonitor(REF)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getConnectionMonitor(REF, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("guards against path traversal, missing ids and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/x").origin).toBe("https://management.azure.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const evil = new OrchidClient({ fetch });
    await expect(
      evil.getConnectionMonitor({ ...REF, connectionMonitorName: "../../secrets" })
    ).rejects.toThrow("Invalid path parameter");
    await expect(evil.getConnectionMonitor({ ...REF, connectionMonitorName: "" })).rejects.toThrow(
      "Missing path parameter"
    );
    await expect(
      evil.getConnectionMonitor({
        resourceGroupName: "rg1",
        networkWatcherName: "nw1",
        connectionMonitorName: "cm1",
      })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getConnectionMonitor(REF)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and returns JSON text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "cm1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "connection_monitors_list");
    if (!tool) {
      throw new Error("connection_monitors_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", networkWatcherName: "nw1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"cm1"}]}');
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("connection_monitors_get", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("connection_monitors_get", {
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutating handlers forward bodies and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cm1" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    await server.callTool("connection_monitors_update_tags", {
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
      body: { tags: { a: "b" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { a: "b" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
