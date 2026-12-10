import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PacketCapture,
  type PacketCaptureResult,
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
const RESOURCE_GROUP = "rg-network";
const WATCHER = "watcher-eastus";
const CAPTURE = "capture-1";
const WATCHER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers/${WATCHER}`;
const CAPTURE_PATH = `${WATCHER_PATH}/packetCaptures/${CAPTURE}`;
const WATCHER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CAPTURE_TEMPLATE = `${WATCHER_TEMPLATE}/packetCaptures/{packetCaptureName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      `DELETE ${WATCHER_TEMPLATE}`,
      `GET ${WATCHER_TEMPLATE}`,
      `PUT ${WATCHER_TEMPLATE}`,
      `POST ${WATCHER_TEMPLATE}/configureFlowLog`,
      `POST ${WATCHER_TEMPLATE}/ipFlowVerify`,
      `POST ${WATCHER_TEMPLATE}/nextHop`,
      `GET ${WATCHER_TEMPLATE}/packetCaptures`,
      `DELETE ${CAPTURE_TEMPLATE}`,
      `GET ${CAPTURE_TEMPLATE}`,
      `PUT ${CAPTURE_TEMPLATE}`,
      `POST ${CAPTURE_TEMPLATE}/queryStatus`,
      `POST ${CAPTURE_TEMPLATE}/stop`,
      `POST ${WATCHER_TEMPLATE}/queryFlowLogStatus`,
      `POST ${WATCHER_TEMPLATE}/queryTroubleshootResult`,
      `POST ${WATCHER_TEMPLATE}/securityGroupView`,
      `POST ${WATCHER_TEMPLATE}/topology`,
      `POST ${WATCHER_TEMPLATE}/troubleshoot`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkWatcherClient", () => {
  test("listNetworkWatchers targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: WATCHER_PATH, name: WATCHER, location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkWatcherClient({ fetch, token: "secret-token" });
    const result = await client.listNetworkWatchers(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createPacketCapture sends a JSON body and returns the created session", async () => {
    const body: PacketCapture = {
      properties: {
        target: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1`,
        storageLocation: { storageId: "storage-account-id", storagePath: "https://storage/capture" },
        bytesToCapturePerPacket: 1024,
        filters: [{ protocol: "TCP", localPort: "80" }],
      },
    };
    const created: PacketCaptureResult = {
      id: CAPTURE_PATH,
      name: CAPTURE,
      properties: {
        target: body.properties.target,
        storageLocation: body.properties.storageLocation,
        provisioningState: "Succeeded",
      },
    };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CAPTURE_PATH);
  });

  test("verifyIpFlow and getNextHop post bodies to the watcher action paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ access: "Allow", ruleName: "rule-1" }) : json({ nextHopType: "Internet" })
    );
    const client = createClient({ fetch });
    const flow = await client.verifyIpFlow(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, {
      targetResourceId: "vm-id",
      direction: "Outbound",
      protocol: "TCP",
      localPort: "80",
      remotePort: "443",
      localIPAddress: "10.0.0.4",
      remoteIPAddress: "10.0.0.5",
    });
    expect(flow).toEqual({ access: "Allow", ruleName: "rule-1" });
    const hop = await client.getNextHop(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, {
      targetResourceId: "vm-id",
      sourceIPAddress: "10.0.0.4",
      destinationIPAddress: "10.0.0.5",
    });
    expect(hop).toEqual({ nextHopType: "Internet" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/ipFlowVerify`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${WATCHER_PATH}/nextHop`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("POST");
  });

  test("deleteNetworkWatcher and stopPacketCapture resolve without a payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, WATCHER)).resolves.toBeUndefined();
    await expect(client.stopPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CAPTURE_PATH}/stop`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const topology = { id: "topology-id", resources: [{ name: "vm1", location: "eastus" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(topology)
    );
    const client = new NetworkWatcherClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getTopology(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, { targetResourceGroupName: RESOURCE_GROUP })
    ).resolves.toEqual(topology);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkWatcherClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAllNetworkWatchers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new NetworkWatcherClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, "")).rejects.toThrow(
      "Missing path parameter: packetCaptureName"
    );

    const malformed = new NetworkWatcherClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getPacketCaptureStatus(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new NetworkWatcherClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: WATCHER }] }));
    const tools = createMcpTools(new NetworkWatcherClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"watcher-eastus\"}]}");
  });

  test("network_watchers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("packet_captures_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: CAPTURE_PATH }, 201));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("packet_captures_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkWatcherName: WATCHER,
      packetCaptureName: CAPTURE,
      body: {
        properties: {
          target: "vm-id",
          storageLocation: { storageId: "storage-id" },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { target: "vm-id", storageLocation: { storageId: "storage-id" } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
