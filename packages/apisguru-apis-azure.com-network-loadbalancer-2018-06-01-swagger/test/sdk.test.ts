import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoadBalancer,
  type LoadBalancerListResult,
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

const SUB = "subid";
const RG = "rg1";
const LB_NAME = "lb";

const LB_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers`;
const LB_PATH = `${LB_BASE}/${LB_NAME}`;

const SUB_TEMPLATE = "/subscriptions/{subscriptionId}";
const RG_TEMPLATE = `${SUB_TEMPLATE}/resourceGroups/{resourceGroupName}`;
const LB_TEMPLATE = `${RG_TEMPLATE}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`;

const LOAD_BALANCER: LoadBalancer = {
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB_NAME}`,
  location: "westus",
  name: LB_NAME,
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
  sku: { name: "Basic" },
  tags: { env: "test" },
  type: "Microsoft.Network/loadBalancers",
};

const LIST_RESULT: LoadBalancerListResult = { value: [LOAD_BALANCER] };

const BASE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain(`GET ${SUB_TEMPLATE}/providers/Microsoft.Network/loadBalancers`);
    expect(keys).toContain(`GET ${RG_TEMPLATE}/providers/Microsoft.Network/loadBalancers`);
    expect(keys).toContain(`GET ${LB_TEMPLATE}`);
    expect(keys).toContain(`PUT ${LB_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${LB_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${LB_TEMPLATE}`);
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(operationIds).toContain("LoadBalancers_ListAll");
    expect(operationIds).toContain("LoadBalancers_CreateOrUpdate");
    expect(operationIds).toContain("LoadBalancerProbes_Get");
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: SUB });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    await client.loadBalancersList({ ...BASE_PARAMS, apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LB_BASE);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("loadBalancersGet forwards $expand and encodes segments", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    await client.loadBalancersGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg 1",
      loadBalancerName: "lb/1",
      expand: "frontendIPConfigurations",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers/lb%2F1"
    );
    expect(url.searchParams.get("$expand")).toBe("frontendIPConfigurations");
    expect(url.searchParams.has("api-version")).toBe(true);
  });

  test("loadBalancersCreateOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate({
      ...BASE_PARAMS,
      loadBalancerName: LB_NAME,
      body: LOAD_BALANCER,
    });
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOAD_BALANCER);
  });

  test("loadBalancersUpdateTags patches tags and deletes with DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(LOAD_BALANCER)
    );
    const client = new OrchidClient({ fetch });
    const patched = await client.loadBalancersUpdateTags({
      ...BASE_PARAMS,
      loadBalancerName: LB_NAME,
      body: { tags: { tag1: "value1" } },
    });
    expect(patched).toEqual(LOAD_BALANCER);
    const deleted = await client.loadBalancersDelete({ ...BASE_PARAMS, loadBalancerName: LB_NAME });
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("nested collection endpoints compose the correct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const lb = { ...BASE_PARAMS, loadBalancerName: LB_NAME };
    await client.loadBalancerBackendAddressPoolsList(lb);
    await client.loadBalancerBackendAddressPoolsGet({ ...lb, backendAddressPoolName: "backend" });
    await client.loadBalancerFrontendIPConfigurationsList(lb);
    await client.loadBalancerFrontendIPConfigurationsGet({ ...lb, frontendIPConfigurationName: "frontend" });
    await client.inboundNatRulesList(lb);
    await client.inboundNatRulesGet({ ...lb, inboundNatRuleName: "natRule1.1" });
    await client.loadBalancerLoadBalancingRulesList(lb);
    await client.loadBalancerLoadBalancingRulesGet({ ...lb, loadBalancingRuleName: "rule1" });
    await client.loadBalancerNetworkInterfacesList(lb);
    await client.loadBalancerProbesList(lb);
    await client.loadBalancerProbesGet({ ...lb, probeName: "probe1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${LB_PATH}/backendAddressPools`,
      `${LB_PATH}/backendAddressPools/backend`,
      `${LB_PATH}/frontendIPConfigurations`,
      `${LB_PATH}/frontendIPConfigurations/frontend`,
      `${LB_PATH}/inboundNatRules`,
      `${LB_PATH}/inboundNatRules/natRule1.1`,
      `${LB_PATH}/loadBalancingRules`,
      `${LB_PATH}/loadBalancingRules/rule1`,
      `${LB_PATH}/networkInterfaces`,
      `${LB_PATH}/probes`,
      `${LB_PATH}/probes/probe1`,
    ]);
  });

  test("inboundNatRulesCreateOrUpdate and Delete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ id: "nat", name: "natRule1.1" })
    );
    const client = new OrchidClient({ fetch });
    const lb = { ...BASE_PARAMS, loadBalancerName: LB_NAME, inboundNatRuleName: "natRule1.1" };
    const created = await client.inboundNatRulesCreateOrUpdate({
      ...lb,
      body: { properties: { backendPort: 3389, frontendPort: 3390, protocol: "Tcp" } },
    });
    expect(created).toEqual({ id: "nat", name: "natRule1.1" });
    await client.inboundNatRulesDelete(lb);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { backendPort: 3389, frontendPort: 3390, protocol: "Tcp" },
    });
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.loadBalancersListAll({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "load balancer not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .loadBalancersGet({ ...BASE_PARAMS, loadBalancerName: LB_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "load balancer not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/loadBalancers")).toThrow("Unsupported protocol");
    expect(() => client.loadBalancersListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.loadBalancersListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("load_balancers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_get");
    if (!tool) {
      throw new Error("load_balancers_get tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, loadBalancerName: LB_NAME, expand: "sku" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("sku");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch })
    );
    const ok = await server.callTool("load_balancers_list_all", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(server.listTools()).toHaveLength(19);
    expect(server.listTools()[0]?.name).toBe("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
