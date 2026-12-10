import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const TEMPLATE_CHILD =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}";
const LB_PATH = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers";
const LB_NAME_PATH = `${LB_PATH}/lb`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the load balancer document", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers"
    );
    expect(keys).toContain(`GET ${TEMPLATE}`);
    expect(keys).toContain(`DELETE ${TEMPLATE_CHILD}`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}`);
    expect(keys).toContain(`PUT ${TEMPLATE_CHILD}`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/backendAddressPools`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/backendAddressPools/{backendAddressPoolName}`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/frontendIPConfigurations`);
    expect(keys).toContain(
      `GET ${TEMPLATE_CHILD}/frontendIPConfigurations/{frontendIPConfigurationName}`
    );
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/inboundNatRules`);
    expect(keys).toContain(`DELETE ${TEMPLATE_CHILD}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`PUT ${TEMPLATE_CHILD}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/loadBalancingRules`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/loadBalancingRules/{loadBalancingRuleName}`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/networkInterfaces`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/probes`);
    expect(keys).toContain(`GET ${TEMPLATE_CHILD}/probes/{probeName}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllLoadBalancers hits the subscription collection with api-version", async () => {
    const payload = { value: [{ id: LB_NAME_PATH, name: "lb", location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAllLoadBalancers();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listLoadBalancers encodes the resource group and honours the api version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listLoadBalancers({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/one",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2Fone/providers/Microsoft.Network/loadBalancers"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getLoadBalancer forwards $expand and the bearer token", async () => {
    const lb = { id: LB_NAME_PATH, name: "lb", location: "westus", sku: { name: "Basic" } };
    const { fetch, calls } = mockFetch(() => json(lb));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      accessToken: "token-value",
    });
    const result = await client.getLoadBalancer({
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      expand: "properties",
    });
    expect(result).toEqual(lb);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LB_NAME_PATH);
    expect(url.searchParams.get("$expand")).toBe("properties");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateLoadBalancer PUTs a JSON body", async () => {
    const body = { location: "eastus", sku: { name: "Standard" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "lb" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdateLoadBalancer({
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body,
    });
    expect(result).toEqual({ ...body, name: "lb" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("deleteLoadBalancer resolves on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.deleteLoadBalancer({ resourceGroupName: "rg1", loadBalancerName: "lb" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("child resource reads expand the path template", async () => {
    const probe = { id: `${LB_NAME_PATH}/probes/probe1`, name: "probe1" };
    const { fetch, calls } = mockFetch(() => json(probe));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.getLoadBalancerProbe({
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      childResourceName: "probe1",
    });
    expect(result).toEqual(probe);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LB_NAME_PATH}/probes/probe1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    const result = await client.listLoadBalancerProbes({
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .listInboundNatRules({ resourceGroupName: "rg1", loadBalancerName: "lb" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.getLoadBalancer({ resourceGroupName: "rg1", loadBalancerName: "lb" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.listLoadBalancingRules({ resourceGroupName: "rg1", loadBalancerName: "lb" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.listLoadBalancerNetworkInterfaces({
        resourceGroupName: "rg1",
        loadBalancerName: "lb",
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("requires a subscription id for subscription scoped paths", () => {
    const client = new OrchidClient();
    expect(client.subscriptionId).toBeUndefined();
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      maxRetries: 0,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(MCP_TOOLS).toHaveLength(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("probe get handler executes the SDK call and returns JSON text", async () => {
    const probe = { id: `${LB_NAME_PATH}/probes/probe1`, name: "probe1" };
    const { fetch, calls } = mockFetch(() => json(probe));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "load_balancer_probes_get");
    if (!tool) {
      throw new Error("load_balancer_probes_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      probeName: "probe1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(probe));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LB_NAME_PATH}/probes/probe1`);
  });

  test("create handler validates input and sends the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb", location: "eastus" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("load_balancers_create_or_update", {
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const created = await server.callTool("load_balancers_create_or_update", {
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body: { location: "eastus", sku: { name: "Basic" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      sku: { name: "Basic" },
    });
  });

  test("delete handlers report the removed resource", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("inbound_nat_rules_delete", {
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      inboundNatRuleName: "natRule1.1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ deleted: "natRule1.1" }));
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const failure = await server.callTool("load_balancers_list", { resourceGroupName: "rg1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
