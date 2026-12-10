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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-network";
const LOAD_BALANCER = "lb-public";

const SUBSCRIPTION_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/loadBalancers`;
const RESOURCE_GROUP_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/loadBalancers`;
const LOAD_BALANCER_PATH = `${RESOURCE_GROUP_PATH}/${LOAD_BALANCER}`;

const LOAD_BALANCER_RESOURCE: LoadBalancer = {
  etag: "W/\"etag-1\"",
  id: LOAD_BALANCER_PATH,
  location: "eastus",
  name: LOAD_BALANCER,
  properties: {
    frontendIPConfigurations: [
      { id: `${LOAD_BALANCER_PATH}/frontendIPConfigurations/fe-1`, name: "fe-1" },
    ],
    provisioningState: "Succeeded",
    resourceGuid: "9f8e7d6c-5b4a-3210-fedc-ba9876543210",
  },
  tags: { env: "test" },
  type: "Microsoft.Network/loadBalancers",
};

const LOAD_BALANCER_LIST: LoadBalancerListResult = {
  nextLink: `https://management.azure.com${SUBSCRIPTION_PATH}?api-version=2015-06-15&$skip=1`,
  value: [LOAD_BALANCER_RESOURCE],
};

const RG_PARAMS = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP };
const LB_PARAMS = { ...RG_PARAMS, loadBalancerName: LOAD_BALANCER };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "LoadBalancers_ListAll",
      "LoadBalancers_List",
      "LoadBalancers_Delete",
      "LoadBalancers_Get",
      "LoadBalancers_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(LOAD_BALANCER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const result = await client.loadBalancersList({ ...RG_PARAMS, apiVersion: "2016-09-01" });
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOURCE_GROUP_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("loadBalancersGet forwards $expand and encodes every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/one",
      loadBalancerName: "lb one",
      expand: "frontendIPConfigurations",
    });
    expect(result).toEqual(LOAD_BALANCER_RESOURCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2Fone/providers/Microsoft.Network/loadBalancers/lb%20one"
    );
    expect(url.searchParams.get("$expand")).toBe("frontendIPConfigurations");
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
  });

  test("loadBalancersDelete issues a DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancersDelete(LB_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LOAD_BALANCER_PATH);
  });

  test("loadBalancersCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.loadBalancersCreateOrUpdate({
      ...LB_PARAMS,
      body: LOAD_BALANCER_RESOURCE,
    });
    expect(created).toEqual(LOAD_BALANCER_RESOURCE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(LOAD_BALANCER_RESOURCE);
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.loadBalancersListAll({ subscriptionId: SUBSCRIPTION });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(
      LOAD_BALANCER_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .loadBalancersListAll({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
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
    const error = await client.loadBalancersGet(LB_PARAMS).catch((err: unknown) => err);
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
    await expect(client.loadBalancersGet(LB_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/loadBalancers")).toThrow("Unsupported protocol");
    expect(() =>
      client.loadBalancersGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "",
        loadBalancerName: LOAD_BALANCER,
      })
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
      client.loadBalancersListAll({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and serializes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_get");
    if (!tool) {
      throw new Error("load_balancers_get tool missing");
    }
    const result = await tool.handler({ ...LB_PARAMS, expand: "probes" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER_RESOURCE));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("probes");
  });

  test("delete handler resolves to a null text payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_delete");
    if (!tool) {
      throw new Error("load_balancers_delete tool missing");
    }
    const result = await tool.handler(LB_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("create_or_update handler validates the body and PUTs it", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_RESOURCE, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_create_or_update", {
      ...LB_PARAMS,
      body: { location: "eastus", properties: { provisioningState: "Succeeded" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      location: "eastus",
      properties: { provisioningState: "Succeeded" },
    });
    const invalid = await server.callTool("load_balancers_create_or_update", LB_PARAMS);
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list", RG_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LOAD_BALANCER_LIST)).fetch })
    );
    const ok = await server.callTool("load_balancers_list_all", { subscriptionId: SUBSCRIPTION });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER_LIST));
    expect(server.listTools()).toHaveLength(5);
    expect(server.listTools()[0]?.name).toBe("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
