import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkGatewayClient,
  createClient,
  type FetchLike,
  type VirtualNetworkGatewayConnection,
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

function xml(text: string): Response {
  return new Response(text, { status: 200, headers: { "Content-Type": "application/xml" } });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GATEWAY = "vpngw";
const CONNECTION = "connS2S";
const RG_SCOPE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RG}/providers/Microsoft.Network`;
const CONNECTION_PATH = `${RG_SCOPE}/connections/${CONNECTION}`;
const GATEWAY_PATH = `${RG_SCOPE}/virtualNetworkGateways/${GATEWAY}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VirtualNetworkGatewayClient", () => {
  test("listConnections targets the management host with api-version and auth", async () => {
    const payload = { value: [{ name: CONNECTION }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkGatewayClient({ fetch, token: "secret-token" });
    const result = await client.listConnections(SUBSCRIPTION, RG);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RG_SCOPE}/connections`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateConnection sends a JSON body and returns the created resource", async () => {
    const body: VirtualNetworkGatewayConnection = {
      location: "centralus",
      properties: { connectionType: "IPsec", enableBgp: false, routingWeight: 0 },
    };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateConnection(SUBSCRIPTION, RG, CONNECTION, body);
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONNECTION_PATH);
  });

  test("getAdvertisedRoutes forwards the peer query and keeps 202 headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ network: "10.0.0.0/24" }] }, 202, { Location: "https://management.azure.com/op/1" })
    );
    const client = new VirtualNetworkGatewayClient({ fetch });
    const outcome = await client.getAdvertisedRoutes(SUBSCRIPTION, RG, GATEWAY, "10.0.0.1");
    expect(outcome.status).toBe(202);
    expect(outcome.location).toBe("https://management.azure.com/op/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GATEWAY_PATH}/getAdvertisedRoutes`);
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(calls[0]?.method).toBe("POST");
  });

  test("supportedVpnDevices decodes XML payloads as text", async () => {
    const document = "<?xml version=\"1.0\"?><RpVpnDeviceList version=\"1.0\"/>";
    const { fetch } = mockFetch(() => xml(document));
    const client = new VirtualNetworkGatewayClient({ fetch });
    await expect(client.supportedVpnDevices(SUBSCRIPTION, RG, GATEWAY)).resolves.toBe(document);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new VirtualNetworkGatewayClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGateways(SUBSCRIPTION, RG)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VirtualNetworkGatewayClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getGateway(SUBSCRIPTION, RG, GATEWAY).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new VirtualNetworkGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getGateway(SUBSCRIPTION, "..", GATEWAY)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const ok = new VirtualNetworkGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(ok.listGateways(SUBSCRIPTION, RG)).resolves.toEqual({});

    const broken = new VirtualNetworkGatewayClient({
      fetch: mockFetch(() => new Response("{not-json", { headers: { "Content-Type": "application/json" } }))
        .fetch,
      maxRetries: 0,
    });
    await expect(broken.listGateways(SUBSCRIPTION, RG)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new VirtualNetworkGatewayClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("connections_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONNECTION }));
    const tools = createMcpTools(new VirtualNetworkGatewayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "connections_get");
    if (!tool) {
      throw new Error("connections_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONNECTION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${CONNECTION}"}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONNECTION_PATH);
  });

  test("virtual_network_gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch }));
    const invalid = await server.callTool("virtual_network_gateways_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("connections_set_shared_key forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "AzureAbc123" }));
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch }));
    const result = await server.callTool("connections_set_shared_key", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONNECTION,
      body: { value: "AzureAbc123" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: "AzureAbc123" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
