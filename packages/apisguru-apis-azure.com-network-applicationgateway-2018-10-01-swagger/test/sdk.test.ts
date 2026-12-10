import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationGatewayClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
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
const GROUP = "rg1";
const GATEWAY = "appgw";
const GATEWAY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/applicationGateways/${GATEWAY}`;

const GATEWAY_BODY: ApplicationGateway = {
  location: "southcentralus",
  properties: { sku: { capacity: 2, name: "Standard_Small", tier: "Standard" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ApplicationGatewayClient", () => {
  test("listAll targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: GATEWAY, location: "southcentralus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApplicationGatewayClient({ fetch, token: "secret-token" });
    const result = await client.listAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/applicationGateways`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdate sends a JSON body and returns the created gateway", async () => {
    const created = { id: GATEWAY_PATH, ...GATEWAY_BODY };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(SUBSCRIPTION, GROUP, GATEWAY, GATEWAY_BODY);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GATEWAY_BODY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("updateTags patches tags and delete resolves without a body", async () => {
    const patched = { id: GATEWAY_PATH, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(patched) : new Response(null, { status: 204 })));
    const client = createClient({ fetch });
    await expect(client.updateTags(SUBSCRIPTION, GROUP, GATEWAY, { tags: { tag1: "value1" } })).resolves.toEqual(patched);
    await expect(client.delete(SUBSCRIPTION, GROUP, GATEWAY)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("backendHealth posts with the $expand query parameter", async () => {
    const payload = { backendAddressPools: [{ backendHttpSettingsCollection: [{ servers: [{ address: "10.0.0.1", health: "Up" }] }] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.backendHealth(SUBSCRIPTION, GROUP, GATEWAY, { expand: "BackendAddressPool" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GATEWAY_PATH}/backendhealth`);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("start and stop post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(client.start(SUBSCRIPTION, GROUP, GATEWAY)).resolves.toBeUndefined();
    await expect(client.stop(SUBSCRIPTION, GROUP, GATEWAY)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GATEWAY_PATH}/start`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GATEWAY_PATH}/stop`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const options = { id: "/subscriptions/subid/applicationGatewayAvailableSslOptions/default", name: "default" };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(options)
    );
    const client = new ApplicationGatewayClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAvailableSslOptions(SUBSCRIPTION)).resolves.toEqual(options);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ApplicationGatewayClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAvailableWafRuleSets(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ApplicationGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, GROUP, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ApplicationGatewayClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SUBSCRIPTION, GROUP)).rejects.toThrow("Malformed JSON response");

    expect(() => new ApplicationGatewayClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("application_gateways_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: GATEWAY }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ApplicationGatewayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list");
    if (!tool) {
      throw new Error("application_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("application_gateways_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      applicationGatewayName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      applicationGatewayName: GATEWAY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("application_gateways_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: GATEWAY_PATH }, 201));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch }));
    const result = await server.callTool("application_gateways_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      applicationGatewayName: GATEWAY,
      body: GATEWAY_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GATEWAY_BODY);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
