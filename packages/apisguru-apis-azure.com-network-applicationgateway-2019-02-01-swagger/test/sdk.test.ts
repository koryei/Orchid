import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATION_PATHS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayBackendHealthOnDemand,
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

const SUB = "72f988bf-86f1-41af-91ab-2d7cd0dddd4";
const RG = "rg1";
const GW = "appgw";

const GW_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways`;

const GATEWAY_BODY: ApplicationGateway = {
  id: `${GW_ROOT}/${GW}`,
  location: "southcentralus",
  name: GW,
  properties: {
    operationalState: "Running",
    provisioningState: "Succeeded",
    sku: { capacity: 3, name: "Standard_Medium", tier: "Standard" },
  },
  tags: { tag1: "value1" },
  type: "Microsoft.Network/applicationGateways",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop`,
    ]);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("operation path map matches the endpoint manifest", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(OPERATION_PATHS[endpoint.operationId]).toBe(endpoint.path);
    }
    expect(Object.keys(OPERATION_PATHS)).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listAvailableRequestHeaders hits the subscription-scope path with api-version", async () => {
    const payload = ["Accept-Charset", "Accept-Encoding"];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableRequestHeaders({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAvailableSslPredefinedPolicies and getSslPredefinedPolicy build the right paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/predefinedPolicies")
        ? json({ value: [{ name: "AppGwSslPolicy20150501" }] })
        : json({ name: "AppGwSslPolicy20150501" })
    );
    const client = createClient({ fetch });
    const list = await client.listAvailableSslPredefinedPolicies({ subscriptionId: SUB });
    const one = await client.getSslPredefinedPolicy({
      subscriptionId: SUB,
      predefinedPolicyName: "AppGwSslPolicy20150501",
    });
    expect(list.value).toHaveLength(1);
    expect(one.name).toBe("AppGwSslPolicy20150501");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy20150501`
    );
  });

  test("get encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: "my group",
      applicationGatewayName: GW,
    });
    expect(result).toEqual(GATEWAY_BODY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20group/providers/Microsoft.Network/applicationGateways/${GW}`
    );
  });

  test("list and listAll differentiate resource-group and subscription scope", async () => {
    const payload: ApplicationGatewayListResult = { value: [GATEWAY_BODY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await client.listAll({ subscriptionId: SUB });
    await client.list({ subscriptionId: SUB, resourceGroupName: RG });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGateways`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(GW_ROOT);
  });

  test("createOrUpdate issues PUT and updateTags issues PATCH with JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW };
    await client.createOrUpdate({ ...base, body: { location: "westus", tags: { tag1: "value1" } } });
    await client.updateTags({ ...base, body: { tags: { tag2: "value2" } } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { tag1: "value1" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("delete, start and stop issue their verbs and tolerate empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW };
    expect(await client.delete(base)).toBeUndefined();
    expect(await client.start(base)).toBeUndefined();
    expect(await client.stop(base)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${GW_ROOT}/${GW}`,
      `${GW_ROOT}/${GW}/start`,
      `${GW_ROOT}/${GW}/stop`,
    ]);
  });

  test("backendHealth forwards $expand and backendHealthOnDemand posts the probe body", async () => {
    const health: ApplicationGatewayBackendHealth = {
      backendAddressPools: [{ backendAddressPool: { id: "pool" }, backendHttpSettingsCollection: [] }],
    };
    const onDemandBody: ApplicationGatewayBackendHealthOnDemand = {
      backendAddressPool: { id: "pool" },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getBackendHealthOnDemand") ? json(onDemandBody) : json(health)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW };
    const result = await client.backendHealth({ ...base, expand: "BackendAddressPool" });
    const onDemand = await client.backendHealthOnDemand({
      ...base,
      body: { path: "/", protocol: "Http", timeout: 30 },
    });
    expect(result).toEqual(health);
    expect(onDemand).toEqual(onDemandBody);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("BackendAddressPool");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GW_ROOT}/${GW}/getBackendHealthOnDemand`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ path: "/", protocol: "Http", timeout: 30 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(result).toEqual(GATEWAY_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() =>
      safe.get({ subscriptionId: "", resourceGroupName: RG, applicationGatewayName: GW })
    ).toThrow("Missing required path parameter");
    expect(() =>
      safe.get({ subscriptionId: SUB, resourceGroupName: "../etc", applicationGatewayName: GW })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nEvil: 1" } });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("application_gateways_list_all handler executes the SDK call", async () => {
    const payload: ApplicationGatewayListResult = { value: [GATEWAY_BODY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list_all");
    if (!tool) {
      throw new Error("application_gateways_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("application_gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("application_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("application_gateways_create_or_update rejects an unknown property", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GATEWAY_BODY)).fetch }));
    const result = await server.callTool("application_gateways_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { location: "westus", bogus: true },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("application_gateways_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_gateways_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("application_gateways_backend_health_on_demand forwards the probe body", async () => {
    const onDemand: ApplicationGatewayBackendHealthOnDemand = { backendAddressPool: { id: "pool" } };
    const { fetch, calls } = mockFetch(() => json(onDemand));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_backend_health_on_demand");
    if (!tool) {
      throw new Error("application_gateways_backend_health_on_demand tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      expand: "BackendAddressPool",
      body: { path: "/health", protocol: "Https" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(onDemand));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("BackendAddressPool");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ path: "/health", protocol: "Https" });
  });
});
