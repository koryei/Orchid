import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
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

const GATEWAY: ApplicationGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw",
  name: "appgw",
  type: "Microsoft.Network/applicationGateways",
  location: "southcentralus",
  properties: { operationalState: "Running", provisioningState: "Succeeded" },
  sku: { name: "Standard_Medium", tier: "Standard", capacity: 3 },
};

const GATEWAY_LIST: ApplicationGatewayListResult = { value: [GATEWAY] };

const BACKEND_HEALTH: ApplicationGatewayBackendHealth = {
  backendAddressPools: [
    {
      backendAddressPool: { id: `${GATEWAY.id ?? ""}/backendAddressPools/pool` },
      backendHttpSettingsCollection: [
        {
          backendHttpSettings: { id: `${GATEWAY.id ?? ""}/backendHttpSettingsCollection/bhs` },
          servers: [{ address: "10.220.1.4", health: "Up" }],
        },
      ],
    },
  ],
};

const SUB = "sub-id";
const RG = "rg1";
const GW = "appgw";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listAll({ subscriptionId: SUB });
    expect(result).toEqual(GATEWAY_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/applicationGateways`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = createClient({ fetch });
    const result = await client.list({ subscriptionId: SUB, resourceGroupName: "rg one" });
    expect(result).toEqual(GATEWAY_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20one/providers/Microsoft.Network/applicationGateways`
    );
  });

  test("get sends the bearer token and returns one gateway", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW });
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways/${GW}`
    );
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: GATEWAY,
    });
    expect(result.name).toBe("appgw");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GATEWAY);
  });

  test("updateTags issues PATCH with a tags payload", async () => {
    const tagged: ApplicationGateway = { ...GATEWAY, tags: { env: "test" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      tags: { env: "test" },
    });
    expect(result.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("delete resolves on an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("start and stop issue POST to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.start({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW });
    await client.stop({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/${GW}/start`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/${GW}/stop`)).toBe(true);
  });

  test("backendHealth forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_HEALTH));
    const client = new OrchidClient({ fetch });
    const result = await client.backendHealth({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      expand: "backendAddressPools",
    });
    expect(result).toEqual(BACKEND_HEALTH);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/${GW}/backendhealth`)).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("backendAddressPools");
  });

  test("backendHealthOnDemand posts the probe body", async () => {
    const onDemand = { backendAddressPool: { id: "pool" }, backendHealthHttpSettings: { servers: [] } };
    const { fetch, calls } = mockFetch(() => json(onDemand));
    const client = new OrchidClient({ fetch });
    const result = await client.backendHealthOnDemand({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      probe: { protocol: "Http", path: "/", timeout: 30 },
    });
    expect(result).toEqual(onDemand);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ protocol: "Http", path: "/", timeout: 30 });
  });

  test("listAvailableRequestHeaders returns a string array", async () => {
    const { fetch } = mockFetch(() => json(["Accept-Charset"]));
    const client = new OrchidClient({ fetch });
    await expect(client.listAvailableRequestHeaders({ subscriptionId: SUB })).resolves.toEqual([
      "Accept-Charset",
    ]);
  });

  test("getSslPredefinedPolicy encodes the policy name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AppGwSslPolicy20150501" }));
    const client = new OrchidClient({ fetch });
    await client.getSslPredefinedPolicy({
      subscriptionId: SUB,
      predefinedPolicyName: "AppGwSslPolicy 20150501",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy%2020150501`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW })
    ).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAll({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InvalidRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/applicationGateways")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.list({ subscriptionId: "", resourceGroupName: RG })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_all");
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "AuthorizationFailed" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler returns a null payload and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });

  test("backend_health_on_demand rejects a probe of the wrong shape", async () => {
    const { fetch } = mockFetch(() => json(BACKEND_HEALTH));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_health_on_demand");
    if (!tool) {
      throw new Error("backend_health_on_demand tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      probe: { protocol: "Ftp" },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });
});
