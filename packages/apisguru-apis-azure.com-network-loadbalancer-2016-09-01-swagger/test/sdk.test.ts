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

const SUBSCRIPTION_PATH = "/subscriptions/sub-1/providers/Microsoft.Network/loadBalancers";
const GROUP_PATH = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/loadBalancers";
const NAMED_PATH = `${GROUP_PATH}/lb-1`;

const LOAD_BALANCER: LoadBalancer = {
  id: NAMED_PATH,
  location: "westus",
  name: "lb-1",
  tags: { env: "test" },
  type: "Microsoft.Network/loadBalancers",
  etag: "W/\"etag-1\"",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "guid-1",
    frontendIPConfigurations: [
      {
        id: `${NAMED_PATH}/frontendIPConfigurations/fe-1`,
        name: "fe-1",
        properties: {
          privateIPAddress: "10.0.0.4",
          privateIPAllocationMethod: "Static",
          provisioningState: "Succeeded",
        },
      },
    ],
    backendAddressPools: [{ id: `${NAMED_PATH}/backendAddressPools/be-1`, name: "be-1" }],
    loadBalancingRules: [
      {
        id: `${NAMED_PATH}/loadBalancingRules/rule-1`,
        name: "rule-1",
        properties: { protocol: "Tcp", frontendPort: 80, backendPort: 80 },
      },
    ],
    probes: [
      {
        id: `${NAMED_PATH}/probes/probe-1`,
        name: "probe-1",
        properties: { protocol: "Http", port: 80, requestPath: "/health" },
      },
    ],
  },
};

const LOAD_BALANCER_LIST: LoadBalancerListResult = {
  nextLink: `${SUBSCRIPTION_PATH}?$skip=1`,
  value: [LOAD_BALANCER],
};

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
    const result = await client.loadBalancersListAll({ subscriptionId: "sub-1" });
    expect(result).toEqual(LOAD_BALANCER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList encodes path segments and forwards apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.loadBalancersList({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/one",
      apiVersion: "2017-06-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2Fone/providers/Microsoft.Network/loadBalancers"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
  });

  test("loadBalancersGet sends $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersGet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      expand: "frontendIPConfigurations",
    });
    expect(result.name).toBe("lb-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NAMED_PATH);
    expect(url.searchParams.get("$expand")).toBe("frontendIPConfigurations");
  });

  test("loadBalancersCreateOrUpdate PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      body: { location: "westus", properties: { provisioningState: "Succeeded" } },
    });
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { provisioningState: "Succeeded" },
    });
  });

  test("loadBalancersDelete resolves on 202 and 204 without a body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancersDelete({ subscriptionId: "sub-1", resourceGroupName: "rg-1", loadBalancerName: "lb-1" })
    ).resolves.toBeUndefined();
    await expect(
      client.loadBalancersDelete({ subscriptionId: "sub-1", resourceGroupName: "rg-1", loadBalancerName: "lb-1" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(NAMED_PATH);
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.loadBalancersListAll({ subscriptionId: "sub-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersListAll({ subscriptionId: "sub-1" })).resolves.toEqual(
      LOAD_BALANCER_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .loadBalancersGet({ subscriptionId: "sub-1", resourceGroupName: "rg-1", loadBalancerName: "lb-1" })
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
      .loadBalancersGet({ subscriptionId: "sub-1", resourceGroupName: "rg-1", loadBalancerName: "lb-1" })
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
    await expect(client.loadBalancersListAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/loadBalancers")).toThrow("Unsupported protocol");
    await expect(client.loadBalancersListAll({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({ accessToken: "bad\r\nheader" });
    await expect(crlfClient.loadBalancersListAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
      client.loadBalancersListAll({ subscriptionId: "sub-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    ]);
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
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      expand: "probes",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("probes");
  });

  test("load_balancers_create_or_update validates the body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_create_or_update", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      body: { properties: { probes: [{ properties: { protocol: "Udp", port: 80 } }] } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const ok = await server.callTool("load_balancers_create_or_update", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      body: LOAD_BALANCER,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(JSON.parse(JSON.stringify(LOAD_BALANCER)));
  });

  test("load_balancers_delete handler reports the deleted resource", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_delete", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      loadBalancerName: "lb-1",
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list_all", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list_all", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LOAD_BALANCER_LIST)).fetch })
    );
    const ok = await server.callTool("load_balancers_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER_LIST));
    expect(server.listTools()).toHaveLength(5);
    expect(server.listTools().map((tool) => tool.name)).toContain("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
