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

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const RG = "rg1";
const NW = "nw1";
const CM = "cm1";
const PC = "pc1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
    });
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0 && e.path.startsWith("/"))).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus`
    );
  });
});

describe("NetworkWatcherClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NW }] }));
    const client = new NetworkWatcherClient({ fetch });
    const result = await client.networkWatchersListAll(SUB);
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkWatchers`);
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x", name: NW }));
    const client = createClient({ fetch, accessToken: "token-1" });
    const watcher = await client.networkWatchersGet(SUB, RG, NW);
    expect(watcher.name).toBe(NW);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("networkWatchersCreateOrUpdate puts a JSON body and UpdateTags patches it", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW, tags: { tag1: "value1" } }));
    const client = new NetworkWatcherClient({ fetch });
    await client.networkWatchersCreateOrUpdate(SUB, RG, NW, { location: "eastus" });
    await client.networkWatchersUpdateTags(SUB, RG, NW, { tags: { tag1: "value1" } });
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.body).toBe("{\"location\":\"eastus\"}");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkWatchersDelete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetworkWatcherClient({ fetch });
    await expect(client.networkWatchersDelete(SUB, RG, NW)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("post analysis operations forward their bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/availableProvidersList")) {
        return json({ countries: [{ countryName: "United States" }] });
      }
      if (url.pathname.endsWith("/azureReachabilityReport")) {
        return json({ aggregationLevel: "State", providerLocation: { country: "US" }, reachabilityReport: [] });
      }
      return json({ targetResourceId: "rid", properties: { storageId: "sid", enabled: true } });
    });
    const client = new NetworkWatcherClient({ fetch });
    const providers = await client.networkWatchersListAvailableProviders(SUB, RG, NW, { country: "United States" });
    expect(providers.countries).toHaveLength(1);
    const report = await client.networkWatchersGetAzureReachabilityReport(SUB, RG, NW, {
      providerLocation: { country: "United States" },
      startTime: "2017-09-07T00:00:00Z",
      endTime: "2017-09-10T00:00:00Z",
    });
    expect(report.aggregationLevel).toBe("State");
    const flow = await client.networkWatchersSetFlowLogConfiguration(SUB, RG, NW, {
      targetResourceId: "rid",
      properties: { storageId: "sid", enabled: true },
    });
    expect(flow.properties.enabled).toBe(true);
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST", "POST"]);
    const reportUrl = new URL(calls[1]?.url ?? "");
    expect(reportUrl.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}/azureReachabilityReport`
    );
  });

  test("connection monitor lifecycle covers list, get, create, query, start, stop, delete", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/query")) return json({ sourceStatus: "Active", states: [] });
      if (url.pathname.endsWith("/start") || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 202 });
      }
      if (url.pathname.endsWith("/connectionMonitors")) return json({ value: [{ name: CM }] });
      if (url.pathname.endsWith(CM) && calls.length === 7) return new Response(null, { status: 204 });
      return json({ name: CM, properties: { source: { resourceId: "src" }, destination: { address: "bing.com" } } });
    });
    const client = new NetworkWatcherClient({ fetch });
    expect((await client.connectionMonitorsList(SUB, RG, NW)).value).toHaveLength(1);
    expect((await client.connectionMonitorsGet(SUB, RG, NW, CM)).name).toBe(CM);
    const created = await client.connectionMonitorsCreateOrUpdate(SUB, RG, NW, CM, {
      properties: { source: { resourceId: "src" }, destination: { address: "bing.com", port: 80 } },
    });
    expect(created.properties?.destination.address).toBe("bing.com");
    expect((await client.connectionMonitorsQuery(SUB, RG, NW, CM)).sourceStatus).toBe("Active");
    await expect(client.connectionMonitorsStart(SUB, RG, NW, CM)).resolves.toBeUndefined();
    await expect(client.connectionMonitorsStop(SUB, RG, NW, CM)).resolves.toBeUndefined();
    await expect(client.connectionMonitorsDelete(SUB, RG, NW, CM)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "POST", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith(`/connectionMonitors/${CM}/query`)).toBe(true);
  });

  test("packet capture operations cover list, get, create, status, stop and delete", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/queryStatus")) return json({ name: PC, packetCaptureStatus: "Stopped" });
      if (url.pathname.endsWith("/stop")) return new Response(null, { status: 202 });
      if (url.pathname.endsWith("/packetCaptures")) return json({ value: [{ name: PC }] });
      if (calls.length === 6) return new Response(null, { status: 204 });
      return json({ name: PC, properties: { target: "vm1", storageLocation: { filePath: "capture/pc1.cap" } } });
    });
    const client = new NetworkWatcherClient({ fetch });
    expect((await client.packetCapturesList(SUB, RG, NW)).value).toHaveLength(1);
    expect((await client.packetCapturesGet(SUB, RG, NW, PC)).name).toBe(PC);
    await client.packetCapturesCreate(SUB, RG, NW, PC, {
      properties: { target: "vm1", storageLocation: { filePath: "capture/pc1.cap" } },
    });
    expect((await client.packetCapturesGetStatus(SUB, RG, NW, PC)).packetCaptureStatus).toBe("Stopped");
    await expect(client.packetCapturesStop(SUB, RG, NW, PC)).resolves.toBeUndefined();
    await expect(client.packetCapturesDelete(SUB, RG, NW, PC)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "DELETE"]);
  });

  test("diagnostic operations return typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/connectivityCheck")) return json({ connectionStatus: "Connected", hops: [] });
      if (url.pathname.endsWith("/ipFlowVerify")) return json({ access: "Allow", ruleName: "Rule1" });
      if (url.pathname.endsWith("/nextHop")) return json({ nextHopType: "VnetLocal", nextHopIpAddress: "10.0.0.1" });
      if (url.pathname.endsWith("/queryFlowLogStatus")) {
        return json({ targetResourceId: "rid", properties: { storageId: "sid", enabled: true } });
      }
      if (url.pathname.endsWith("/queryTroubleshootResult")) return json({ code: "UnHealthy", results: [] });
      if (url.pathname.endsWith("/securityGroupView")) return json({ networkInterfaces: [{ id: "nic1" }] });
      if (url.pathname.endsWith("/topology")) return json({ id: "topology-id", resources: [] });
      return json({ code: "UnHealthy", results: [] });
    });
    const client = new NetworkWatcherClient({ fetch });
    expect(
      (
        await client.networkWatchersCheckConnectivity(SUB, RG, NW, {
          source: { resourceId: "src" },
          destination: { address: "bing.com" },
        })
      ).connectionStatus
    ).toBe("Connected");
    expect(
      (
        await client.networkWatchersVerifyIPFlow(SUB, RG, NW, {
          targetResourceId: "vm1",
          direction: "Inbound",
          protocol: "TCP",
          localPort: "80",
          remotePort: "443",
          localIPAddress: "10.0.0.4",
          remoteIPAddress: "10.0.0.5",
        })
      ).access
    ).toBe("Allow");
    expect(
      (
        await client.networkWatchersGetNextHop(SUB, RG, NW, {
          targetResourceId: "vm1",
          sourceIPAddress: "10.0.0.4",
          destinationIPAddress: "10.0.0.5",
        })
      ).nextHopType
    ).toBe("VnetLocal");
    expect(
      (await client.networkWatchersGetFlowLogStatus(SUB, RG, NW, { targetResourceId: "nsg1" })).properties.enabled
    ).toBe(true);
    expect(
      (await client.networkWatchersGetTroubleshootingResult(SUB, RG, NW, { targetResourceId: "gw" })).code
    ).toBe("UnHealthy");
    expect(
      (await client.networkWatchersGetVMSecurityRules(SUB, RG, NW, { targetResourceId: "vm1" })).networkInterfaces
    ).toHaveLength(1);
    expect((await client.networkWatchersGetTopology(SUB, RG, NW, { targetResourceGroupName: RG })).id).toBe(
      "topology-id"
    );
    expect(
      (
        await client.networkWatchersGetTroubleshooting(SUB, RG, NW, {
          targetResourceId: "gw",
          properties: { storageId: "sid", storagePath: "path" },
        })
      ).code
    ).toBe("UnHealthy");
    expect(calls).toHaveLength(8);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersGet(SUB, RG, NW)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkWatcherClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const ftpClient = new NetworkWatcherClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("blocks absolute and protocol-relative URLs in the path", () => {
    const client = new NetworkWatcherClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("Absolute URL not allowed in path");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Absolute URL not allowed in path");
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch });
    await expect(client.networkWatchersGet("", RG, NW)).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new NetworkWatcherClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.networkWatchersListAll(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: NW }] }));
    const tools = createMcpTools(new NetworkWatcherClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"nw1\"}]}");
  });

  test("network_watchers_get validates its required path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW }));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("network_watchers_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("network_watchers_check_connectivity reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const failure = await server.callTool("network_watchers_check_connectivity", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      body: { source: { resourceId: "src" }, destination: { address: "bing.com" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("packet_captures_create passes the body through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PC }));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("packet_captures_create", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: PC,
      body: { properties: { target: "vm1", storageLocation: { filePath: "capture/pc1.cap" } } },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}/packetCaptures/${PC}`
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.target).toBe("vm1");
  });

  test("delete tools resolve to a text confirmation", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("connection_monitors_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      connectionMonitorName: CM,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
    expect(server.name).toContain("networkwatcher");
    expect(server.version).toBe("2018-04-01");
  });
});
