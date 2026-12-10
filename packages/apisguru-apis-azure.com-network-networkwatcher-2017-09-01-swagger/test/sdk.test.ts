import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FlowLogInformation,
  type NetworkWatcher,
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
const WATCHER = "nw1";
const RG = "rg1";
const BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${WATCHER}`;
const TEMPLATE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
  `DELETE ${TEMPLATE_BASE}`,
  `GET ${TEMPLATE_BASE}`,
  `PATCH ${TEMPLATE_BASE}`,
  `PUT ${TEMPLATE_BASE}`,
  `POST ${TEMPLATE_BASE}/availableProvidersList`,
  `POST ${TEMPLATE_BASE}/azureReachabilityReport`,
  `POST ${TEMPLATE_BASE}/configureFlowLog`,
  `POST ${TEMPLATE_BASE}/connectivityCheck`,
  `POST ${TEMPLATE_BASE}/ipFlowVerify`,
  `POST ${TEMPLATE_BASE}/nextHop`,
  `GET ${TEMPLATE_BASE}/packetCaptures`,
  `DELETE ${TEMPLATE_BASE}/packetCaptures/{packetCaptureName}`,
  `GET ${TEMPLATE_BASE}/packetCaptures/{packetCaptureName}`,
  `PUT ${TEMPLATE_BASE}/packetCaptures/{packetCaptureName}`,
  `POST ${TEMPLATE_BASE}/packetCaptures/{packetCaptureName}/queryStatus`,
  `POST ${TEMPLATE_BASE}/packetCaptures/{packetCaptureName}/stop`,
  `POST ${TEMPLATE_BASE}/queryFlowLogStatus`,
  `POST ${TEMPLATE_BASE}/queryTroubleshootResult`,
  `POST ${TEMPLATE_BASE}/securityGroupView`,
  `POST ${TEMPLATE_BASE}/topology`,
  `POST ${TEMPLATE_BASE}/troubleshoot`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkWatcherClient", () => {
  test("listNetworkWatchers targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: BASE, name: WATCHER }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkWatcherClient({ fetch, token: "secret-token" });
    const result = await client.listNetworkWatchers(SUBSCRIPTION, RG);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateNetworkWatcher sends a JSON body and returns the watcher", async () => {
    const watcher: NetworkWatcher = { location: "eastus", tags: { env: "test" } };
    const { fetch, calls } = mockFetch(() => json(watcher, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateNetworkWatcher(SUBSCRIPTION, RG, WATCHER, watcher);
    expect(result).toEqual(watcher);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(watcher);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE);
  });

  test("updateNetworkWatcherTags uses PATCH and delete resolves on 204", async () => {
    const updated = { name: WATCHER, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(updated) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.updateNetworkWatcherTags(SUBSCRIPTION, RG, WATCHER, { tags: { tag1: "value1" } })
    ).resolves.toEqual(updated);
    await expect(client.deleteNetworkWatcher(SUBSCRIPTION, RG, WATCHER)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(BASE);
  });

  test("setFlowLogConfiguration posts the flow log body", async () => {
    const body: FlowLogInformation = {
      targetResourceId: `${BASE}/flow`,
      properties: { enabled: true, storageId: "/subscriptions/storage" },
    };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch });
    await expect(client.setFlowLogConfiguration(SUBSCRIPTION, RG, WATCHER, body)).resolves.toEqual(body);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/configureFlowLog`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetworkWatcherClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPacketCaptures(SUBSCRIPTION, RG, WATCHER)).resolves.toEqual({ value: [] });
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
    await expect(traversal.getNetworkWatcher(SUBSCRIPTION, RG, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkWatcherClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkWatcherClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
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
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"nw1\"}]}");
  });

  test("network_watchers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const invalid = await server.callTool("network_watchers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("packet_captures_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "pc1" }, 201));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("packet_captures_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkWatcherName: WATCHER,
      packetCaptureName: "pc1",
      body: {
        properties: {
          target: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RG}/providers/Microsoft.Compute/virtualMachines/vm1`,
          storageLocation: { storageId: "/subscriptions/storage" },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.properties.storageLocation).toEqual({ storageId: "/subscriptions/storage" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
