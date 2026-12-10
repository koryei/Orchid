import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoadBalancerListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type FetchHandler = (url: URL, init: RequestInit | undefined, call: number) => Response;

function mockFetch(handler: FetchHandler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "sub-1";
const RG = "rg1";
const LB = "lb1";

const LB_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers`;
const LB_ITEM = `${LB_BASE}/${LB}`;

const LOAD_BALANCER_PAYLOAD = {
  id: LB_ITEM,
  location: "westus",
  name: LB,
  type: "Microsoft.Network/loadBalancers",
  properties: { provisioningState: "Succeeded" },
};

const LOAD_BALANCER_LIST: LoadBalancerListResult = {
  nextLink: "https://management.azure.com/next",
  value: [LOAD_BALANCER_PAYLOAD],
};

interface EndpointCase {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly run: (client: OrchidClient) => Promise<unknown>;
}

const ENDPOINT_CASES: readonly EndpointCase[] = [
  {
    name: "loadBalancersListAll",
    method: "GET",
    path: `/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers`,
    run: (client) => client.loadBalancersListAll({ subscriptionId: SUB }),
  },
  {
    name: "loadBalancersList",
    method: "GET",
    path: LB_BASE,
    run: (client) => client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG }),
  },
  {
    name: "loadBalancersDelete",
    method: "DELETE",
    path: LB_ITEM,
    run: (client) =>
      client.loadBalancersDelete({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB }),
  },
  {
    name: "loadBalancersGet",
    method: "GET",
    path: LB_ITEM,
    run: (client) =>
      client.loadBalancersGet({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB }),
  },
  {
    name: "loadBalancersUpdateTags",
    method: "PATCH",
    path: LB_ITEM,
    run: (client) =>
      client.loadBalancersUpdateTags({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        body: { tags: { env: "test" } },
      }),
  },
  {
    name: "loadBalancersCreateOrUpdate",
    method: "PUT",
    path: LB_ITEM,
    run: (client) =>
      client.loadBalancersCreateOrUpdate({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        body: LOAD_BALANCER_PAYLOAD,
      }),
  },
  {
    name: "loadBalancerBackendAddressPoolsList",
    method: "GET",
    path: `${LB_ITEM}/backendAddressPools`,
    run: (client) =>
      client.loadBalancerBackendAddressPoolsList({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
      }),
  },
  {
    name: "loadBalancerBackendAddressPoolsGet",
    method: "GET",
    path: `${LB_ITEM}/backendAddressPools/backend`,
    run: (client) =>
      client.loadBalancerBackendAddressPoolsGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        backendAddressPoolName: "backend",
      }),
  },
  {
    name: "loadBalancerFrontendIPConfigurationsList",
    method: "GET",
    path: `${LB_ITEM}/frontendIPConfigurations`,
    run: (client) =>
      client.loadBalancerFrontendIPConfigurationsList({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
      }),
  },
  {
    name: "loadBalancerFrontendIPConfigurationsGet",
    method: "GET",
    path: `${LB_ITEM}/frontendIPConfigurations/frontend`,
    run: (client) =>
      client.loadBalancerFrontendIPConfigurationsGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        frontendIPConfigurationName: "frontend",
      }),
  },
  {
    name: "inboundNatRulesList",
    method: "GET",
    path: `${LB_ITEM}/inboundNatRules`,
    run: (client) =>
      client.inboundNatRulesList({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB }),
  },
  {
    name: "inboundNatRulesDelete",
    method: "DELETE",
    path: `${LB_ITEM}/inboundNatRules/natRule1`,
    run: (client) =>
      client.inboundNatRulesDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        inboundNatRuleName: "natRule1",
      }),
  },
  {
    name: "inboundNatRulesGet",
    method: "GET",
    path: `${LB_ITEM}/inboundNatRules/natRule1`,
    run: (client) =>
      client.inboundNatRulesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        inboundNatRuleName: "natRule1",
      }),
  },
  {
    name: "inboundNatRulesCreateOrUpdate",
    method: "PUT",
    path: `${LB_ITEM}/inboundNatRules/natRule1`,
    run: (client) =>
      client.inboundNatRulesCreateOrUpdate({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        inboundNatRuleName: "natRule1",
        body: { name: "natRule1", properties: { frontendPort: 3390, backendPort: 3389 } },
      }),
  },
  {
    name: "loadBalancerLoadBalancingRulesList",
    method: "GET",
    path: `${LB_ITEM}/loadBalancingRules`,
    run: (client) =>
      client.loadBalancerLoadBalancingRulesList({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
      }),
  },
  {
    name: "loadBalancerLoadBalancingRulesGet",
    method: "GET",
    path: `${LB_ITEM}/loadBalancingRules/rule1`,
    run: (client) =>
      client.loadBalancerLoadBalancingRulesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        loadBalancingRuleName: "rule1",
      }),
  },
  {
    name: "loadBalancerNetworkInterfacesList",
    method: "GET",
    path: `${LB_ITEM}/networkInterfaces`,
    run: (client) =>
      client.loadBalancerNetworkInterfacesList({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
      }),
  },
  {
    name: "loadBalancerProbesList",
    method: "GET",
    path: `${LB_ITEM}/probes`,
    run: (client) =>
      client.loadBalancerProbesList({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB }),
  },
  {
    name: "loadBalancerProbesGet",
    method: "GET",
    path: `${LB_ITEM}/probes/probe1`,
    run: (client) =>
      client.loadBalancerProbesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        probeName: "probe1",
      }),
  },
];

const SPEC_ENDPOINTS: readonly string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
  "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
];

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers all 19 spec operations exactly", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys.toSorted()).toEqual([...SPEC_ENDPOINTS].toSorted());
    expect(SDK_ENDPOINTS).toHaveLength(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers all 19 spec operations with schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.toSorted()).toEqual([...SPEC_ENDPOINTS].toSorted());
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});

describe("OrchidClient requests", () => {
  for (const endpoint of ENDPOINT_CASES) {
    test(`${endpoint.name} calls ${endpoint.method} ${endpoint.path}`, async () => {
      const { fetch, calls } = mockFetch(() => json({ value: [] }));
      const client = new OrchidClient({ fetch });
      await endpoint.run(client);
      expect(calls).toHaveLength(1);
      const call = calls[0];
      const url = new URL(call?.url ?? "");
      expect(call?.method).toBe(endpoint.method);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.pathname).toBe(endpoint.path);
      expect(url.searchParams.get("api-version")).toBe("2017-10-01");
      expect(call?.headers.get("Accept")).toBe("application/json");
    });
  }

  test("returns parsed JSON bodies for list and item operations", async () => {
    const { fetch } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch });
    const page = await client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG });
    expect(page).toEqual(LOAD_BALANCER_LIST);
    expect(page.value?.[0]?.name).toBe(LB);
  });

  test("forwards $expand on get operations", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.loadBalancersGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      expand: "properties",
    });
    await client.inboundNatRulesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      inboundNatRuleName: "natRule1",
      expand: "properties",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("properties");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("properties");
  });

  test("serializes PUT and PATCH bodies with a JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.loadBalancersUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      body: { tags: { env: "test" } },
    });
    await client.loadBalancersCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      body: LOAD_BALANCER_PAYLOAD,
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(LOAD_BALANCER_PAYLOAD);
  });

  test("DELETE operations resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancersDelete({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB })
    ).resolves.toBeUndefined();
  });

  test("honours an explicit api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.loadBalancersListAll({ subscriptionId: SUB, apiVersion: "2018-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("percent-encodes every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerProbesGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/../../etc",
      loadBalancerName: "lb 1",
      probeName: "probe/1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2F..%2F..%2Fetc/providers/Microsoft.Network/loadBalancers/lb%201/probes/probe%2F1"
    );
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancersList({ subscriptionId: "", resourceGroupName: RG })
    ).rejects.toThrow("Missing required path parameter");
    await expect(
      client.loadBalancerProbesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        probeName: "",
      })
    ).rejects.toThrow("Missing required path parameter");
  });
});

describe("OrchidClient resilience and security", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual(LOAD_BALANCER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .loadBalancerProbesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        loadBalancerName: LB,
        probeName: "probe1",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks non-http protocols and keeps hostile paths on the configured origin", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const hostile = client.buildUrl("//evil.example.com/steal");
    expect(hostile.origin).toBe("https://management.azure.com");
    expect(hostile.host).toBe("management.azure.com");
  });

  test("refuses CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(
      client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\ndef" });
    await expect(
      tokenClient.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
      client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: RG }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

const MCP_INPUTS: Readonly<Record<string, unknown>> = {
  load_balancers_list_all: { subscriptionId: SUB },
  load_balancers_list: { subscriptionId: SUB, resourceGroupName: RG },
  load_balancers_delete: { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
  load_balancers_get: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    expand: "properties",
  },
  load_balancers_update_tags: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    body: { tags: { env: "test" } },
  },
  load_balancers_create_or_update: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    body: LOAD_BALANCER_PAYLOAD,
  },
  load_balancer_backend_address_pools_list: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
  },
  load_balancer_backend_address_pools_get: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    backendAddressPoolName: "backend",
  },
  load_balancer_frontend_ip_configurations_list: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
  },
  load_balancer_frontend_ip_configurations_get: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    frontendIPConfigurationName: "frontend",
  },
  inbound_nat_rules_list: { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
  inbound_nat_rules_delete: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    inboundNatRuleName: "natRule1",
  },
  inbound_nat_rules_get: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    inboundNatRuleName: "natRule1",
  },
  inbound_nat_rules_create_or_update: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    inboundNatRuleName: "natRule1",
    body: { name: "natRule1", properties: { frontendPort: 3390, backendPort: 3389 } },
  },
  load_balancer_load_balancing_rules_list: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
  },
  load_balancer_load_balancing_rules_get: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    loadBalancingRuleName: "rule1",
  },
  load_balancer_network_interfaces_list: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
  },
  load_balancer_probes_list: { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
  load_balancer_probes_get: {
    subscriptionId: SUB,
    resourceGroupName: RG,
    loadBalancerName: LB,
    probeName: "probe1",
  },
};

describe("MCP server", () => {
  test("every tool handler executes its SDK call against the mock server", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    expect(tools).toHaveLength(19);
    expect(Object.keys(MCP_INPUTS).toSorted()).toEqual(tools.map((tool) => tool.name).toSorted());
    for (const tool of tools) {
      const result = await tool.handler(MCP_INPUTS[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content).toHaveLength(1);
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(19);
    const methods = calls.map((call) => call.method);
    expect(methods.filter((method) => method === "DELETE")).toHaveLength(2);
    expect(methods.filter((method) => method === "PUT")).toHaveLength(2);
    expect(methods.filter((method) => method === "PATCH")).toHaveLength(1);
  });

  test("load_balancers_list handler returns serialized data and forwards parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list");
    if (!tool) {
      throw new Error("load_balancers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LB_BASE);
  });

  test("delete tool handlers return the null text payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inbound_nat_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      inboundNatRuleName: "natRule1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("validates input with strict Zod schemas", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const missing = await server.callTool("load_balancers_get", { subscriptionId: SUB });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain("Invalid input");
    const extra = await server.callTool("load_balancers_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      bogus: true,
    });
    expect(extra.isError).toBe(true);
    expect(extra.content[0]?.text).toContain("Invalid input");
  });

  test("reports HTTP failures through the tool result", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("load_balancers_list_all", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const listed = server.listTools();
    expect(listed).toHaveLength(19);
    expect(listed.map((tool) => tool.name)).toContain("load_balancer_probes_get");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    expect(server.name).toBe("apisguru-apis-azure.com-network-loadbalancer-2017-10-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
