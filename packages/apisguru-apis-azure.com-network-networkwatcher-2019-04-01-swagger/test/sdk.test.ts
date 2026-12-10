import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./abort.tmp";

const WATCHER_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1";
const WATCHER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(31);
    expect(SDK_ENDPOINTS.every((e) => e.method.length > 0 && e.path.startsWith("/"))).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(`POST ${WATCHER_TEMPLATE}/topology`);
    expect(keys).toContain(`PUT ${WATCHER_TEMPLATE}/packetCaptures/{packetCaptureName}`);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersGet expands path params and sends api-version", async () => {
    const payload = { name: "nw1", location: "eastus" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(WATCHER_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersListAll honours a custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/azure/" });
    await client.networkWatchersListAll({ subscriptionId: "subid", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/azure/subscriptions/subid/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("packetCapturesCreate serialises the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "pc1" }, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      properties: {
        target: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Compute/virtualMachines/vm1",
        storageLocation: { filePath: "/var/captures/pc1.cap" },
      },
    };
    const result = await client.packetCapturesCreate(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkWatcherName: "nw1",
        packetCaptureName: "pc1",
      },
      body
    );
    expect(result).toEqual({ name: "pc1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/packetCaptures/pc1`);
  });

  test("connectionMonitorsQuery targets the query sub-path with POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ sourceStatus: "Active", states: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionMonitorsQuery({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      connectionMonitorName: "cm1",
    });
    expect(result).toEqual({ sourceStatus: "Active", states: [] });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/connectionMonitors/cm1/query`);
    expect(calls[0]?.body).toBeNull();
  });

  test("networkWatchersGetTopology posts the body to the topology path", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [] }));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersGetTopology(
      { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { targetResourceGroupName: "rg1" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/topology`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ targetResourceGroupName: "rg1" });
  });

  test("networkWatchersDelete tolerates an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersGet({
      subscriptionId: "../evil",
      resourceGroupName: "rg 1",
      networkWatcherName: "nw/1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/..%2Fevil/resourceGroups/rg%201/");
    expect(url.pathname).toContain("/networkWatchers/nw%2F1");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "nw1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.networkWatchersGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(result).toEqual({ name: "nw1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .connectionMonitorsList({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkWatcherName: "nw1",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.networkWatchersList({ subscriptionId: "subid", resourceGroupName: "rg1" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.packetCapturesList({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkWatcherName: "nw1",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("missing signal"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 1_000 });
    const pending = client.networkWatchersListAll({ subscriptionId: "subid" }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 0);
    await expect(pending).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/x", {})).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("buildUrl requires every path parameter", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(WATCHER_TEMPLATE, { subscriptionId: "subid" })).toThrow(
      "Missing path parameter: resourceGroupName"
    );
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
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every endpoint manifest entry has a matching MCP tool", () => {
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nw1", location: "eastus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"nw1","location":"eastus"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(WATCHER_PATH);
  });

  test("packet_captures_create validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "pc1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("packet_captures_create", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("packet_captures_create", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
      body: { properties: { target: "vm1", storageLocation: { filePath: "/tmp/pc1.cap" } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { target: "vm1", storageLocation: { filePath: "/tmp/pc1.cap" } },
    });
  });

  test("network_watchers_get_topology requires a body and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const noBody = await server.callTool("network_watchers_get_topology", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(noBody.isError).toBe(true);

    const failure = await server.callTool("network_watchers_get_topology", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { targetResourceGroupName: "rg1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("listTools mirrors the tool catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = server.listTools();
    expect(listed).toHaveLength(31);
    expect(listed.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((entry) => entry.name));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
