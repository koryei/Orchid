import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcher,
  type NetworkWatcherParams,
  type PacketCaptureParams,
  type ResourceGroupParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "subid";
const RG = "rg1";
const WATCHER_NAME = "nw1";
const CAPTURE_NAME = "pc1";
const WATCHER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers`;
const WATCHER_ITEM = `${WATCHER_PATH}/${WATCHER_NAME}`;
const CAPTURE_ITEM = `${WATCHER_ITEM}/packetCaptures/${CAPTURE_NAME}`;

const WATCHER_PARAMS: NetworkWatcherParams = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  networkWatcherName: WATCHER_NAME,
};
const CAPTURE_PARAMS: PacketCaptureParams = { ...WATCHER_PARAMS, packetCaptureName: CAPTURE_NAME };
const GROUP_PARAMS: ResourceGroupParams = { subscriptionId: SUB_ID, resourceGroupName: RG };

const WATCHER: NetworkWatcher = {
  id: WATCHER_ITEM,
  location: "eastus",
  name: WATCHER_NAME,
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/networkWatchers",
};
const WATCHER_LIST = { value: [WATCHER] };

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "NetworkWatchers_ListAll",
      "NetworkWatchers_List",
      "NetworkWatchers_Delete",
      "NetworkWatchers_Get",
      "NetworkWatchers_CreateOrUpdate",
      "NetworkWatchers_SetFlowLogConfiguration",
      "NetworkWatchers_CheckConnectivity",
      "NetworkWatchers_VerifyIPFlow",
      "NetworkWatchers_GetNextHop",
      "PacketCaptures_List",
      "PacketCaptures_Delete",
      "PacketCaptures_Get",
      "PacketCaptures_Create",
      "PacketCaptures_GetStatus",
      "PacketCaptures_Stop",
      "NetworkWatchers_GetFlowLogStatus",
      "NetworkWatchers_GetTroubleshootingResult",
      "NetworkWatchers_GetVMSecurityRules",
      "NetworkWatchers_GetTopology",
      "NetworkWatchers_GetTroubleshooting",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription scoped collection", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.networkWatchersListAll(SUB_ID);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/networkWatchers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("networkWatchersList interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = createClient({ fetch });
    const result = await client.networkWatchersList(GROUP_PARAMS);
    expect(result.value?.[0]?.name).toBe(WATCHER_NAME);
    expect(calls[0]?.url.pathname).toBe(WATCHER_PATH);
  });

  test("networkWatchersGet, CreateOrUpdate and Delete share the watcher item path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch });
    const fetched = await client.networkWatchersGet(WATCHER_PARAMS);
    expect(fetched.name).toBe(WATCHER_NAME);
    const created = await client.networkWatchersCreateOrUpdate(WATCHER_PARAMS, { location: "eastus" });
    expect(created.properties?.provisioningState).toBe("Succeeded");
    const deleted = await client.networkWatchersDelete(WATCHER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([WATCHER_ITEM, WATCHER_ITEM, WATCHER_ITEM]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("watcher analysis operations post bodies to their action sub-paths", async () => {
    const flowLog = {
      targetResourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1",
      properties: { storageId: "/storage", enabled: true },
    };
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/queryFlowLogStatus") || url.pathname.endsWith("/configureFlowLog")) {
        return json(flowLog);
      }
      if (url.pathname.endsWith("/nextHop")) {
        return json({ nextHopType: "VnetLocal", nextHopIpAddress: "10.0.0.1" });
      }
      if (url.pathname.endsWith("/connectivityCheck")) {
        return json({ connectionStatus: "Connected", hops: [] });
      }
      return json({ access: "Allow", ruleName: "Rule1" });
    });
    const client = new OrchidClient({ fetch });
    await client.networkWatchersSetFlowLogConfiguration(WATCHER_PARAMS, {
      targetResourceId: "/nsg1",
      properties: { storageId: "/storage", enabled: true },
    });
    const connectivity = await client.networkWatchersCheckConnectivity(WATCHER_PARAMS, {
      source: { resourceId: "/vm1" },
      destination: { address: "10.0.0.1", port: 80 },
    });
    expect(connectivity.connectionStatus).toBe("Connected");
    const flow = await client.networkWatchersVerifyIPFlow(WATCHER_PARAMS, {
      targetResourceId: "/vm1",
      direction: "Outbound",
      protocol: "TCP",
      localPort: "80",
      remotePort: "443",
      localIPAddress: "10.0.0.4",
      remoteIPAddress: "10.0.0.5",
    });
    expect(flow.access).toBe("Allow");
    const nextHop = await client.networkWatchersGetNextHop(WATCHER_PARAMS, {
      targetResourceId: "/vm1",
      sourceIPAddress: "10.0.0.4",
      destinationIPAddress: "10.0.0.5",
    });
    expect(nextHop.nextHopType).toBe("VnetLocal");
    const queried = await client.networkWatchersGetFlowLogStatus(WATCHER_PARAMS, { targetResourceId: "/nsg1" });
    expect(queried.properties.enabled).toBe(true);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WATCHER_ITEM}/configureFlowLog`,
      `${WATCHER_ITEM}/connectivityCheck`,
      `${WATCHER_ITEM}/ipFlowVerify`,
      `${WATCHER_ITEM}/nextHop`,
      `${WATCHER_ITEM}/queryFlowLogStatus`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls.every((call) => call.headers.get("Content-Type") === "application/json")).toBe(true);
  });

  test("troubleshooting, security group view and topology operations reach their routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/securityGroupView")
        ? json({ networkInterfaces: [{ id: "/nic1" }] })
        : url.pathname.endsWith("/topology")
          ? json({ id: "topology-id", resources: [{ name: "vm0" }] })
          : json({ code: "UnHealthy", results: [] })
    );
    const client = new OrchidClient({ fetch });
    const initiated = await client.networkWatchersGetTroubleshooting(WATCHER_PARAMS, {
      targetResourceId: "/vm1",
      properties: { storageId: "/storage", storagePath: "https://storage/blob" },
    });
    expect(initiated.code).toBe("UnHealthy");
    const lastResult = await client.networkWatchersGetTroubleshootingResult(WATCHER_PARAMS, {
      targetResourceId: "/vm1",
    });
    expect(lastResult.results).toHaveLength(0);
    const rules = await client.networkWatchersGetVMSecurityRules(WATCHER_PARAMS, { targetResourceId: "/vm1" });
    expect(rules.networkInterfaces?.[0]?.id).toBe("/nic1");
    const topology = await client.networkWatchersGetTopology(WATCHER_PARAMS, { targetResourceGroupName: RG });
    expect(topology.id).toBe("topology-id");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WATCHER_ITEM}/troubleshoot`,
      `${WATCHER_ITEM}/queryTroubleshootResult`,
      `${WATCHER_ITEM}/securityGroupView`,
      `${WATCHER_ITEM}/topology`,
    ]);
  });

  test("packet capture operations use the capture paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/queryStatus")) {
        return json({ name: CAPTURE_NAME, packetCaptureStatus: "Stopped", stopReason: "TimeExceeded" });
      }
      if (url.pathname === `${WATCHER_ITEM}/packetCaptures`) {
        return json({ value: [{ name: CAPTURE_NAME }] });
      }
      return json({ name: CAPTURE_NAME, properties: { target: "/vm1", storageLocation: {} } });
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.packetCapturesList(WATCHER_PARAMS);
    expect(listed.value).toHaveLength(1);
    const capture = await client.packetCapturesGet(CAPTURE_PARAMS);
    expect(capture.name).toBe(CAPTURE_NAME);
    const created = await client.packetCapturesCreate(CAPTURE_PARAMS, {
      properties: { target: "/vm1", storageLocation: { filePath: "/tmp/pc1.cap" } },
    });
    expect(created.name).toBe(CAPTURE_NAME);
    const status = await client.packetCapturesGetStatus(CAPTURE_PARAMS);
    expect(status.packetCaptureStatus).toBe("Stopped");
    await client.packetCapturesStop(CAPTURE_PARAMS);
    await client.packetCapturesDelete(CAPTURE_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WATCHER_ITEM}/packetCaptures`,
      CAPTURE_ITEM,
      CAPTURE_ITEM,
      `${CAPTURE_ITEM}/queryStatus`,
      `${CAPTURE_ITEM}/stop`,
      CAPTURE_ITEM,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection and propagates abort signals", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl("/x").toString()).toContain("/x");

    const { fetch } = mockFetch(() => json(WATCHER_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.networkWatchersListAll(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.networkWatchersListAll(SUB_ID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves function access tokens per request", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.networkWatchersListAll(SUB_ID);
    await client.networkWatchersListAll(SUB_ID);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WATCHER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_LIST));
  });

  test("network_watchers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_get", WATCHER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("network_watchers_create_or_update and packet_captures_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WATCHER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("network_watchers_create_or_update", {
      ...WATCHER_PARAMS,
      body: { location: "eastus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(WATCHER_NAME);
    const deleted = await server.callTool("packet_captures_delete", CAPTURE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("packet capture tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/queryStatus")) {
        return json({ packetCaptureStatus: "Running" });
      }
      return json({ name: CAPTURE_NAME });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("packet_captures_create", {
      ...CAPTURE_PARAMS,
      body: { properties: { target: "/vm1", storageLocation: { filePath: "/tmp/pc1.cap" } } },
    });
    expect(created.isError).toBeUndefined();
    const status = await server.callTool("packet_captures_get_status", CAPTURE_PARAMS);
    expect(JSON.parse(status.content[0]?.text ?? "{}").packetCaptureStatus).toBe("Running");
    const stopped = await server.callTool("packet_captures_stop", CAPTURE_PARAMS);
    expect(stopped.isError).toBeUndefined();
    expect(calls).toHaveLength(3);
  });

  test("rejects invalid bodies and unknown tools, and lists every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("network_watchers_check_connectivity", {
      ...WATCHER_PARAMS,
      body: { source: { port: 1 }, destination: {} },
    });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
