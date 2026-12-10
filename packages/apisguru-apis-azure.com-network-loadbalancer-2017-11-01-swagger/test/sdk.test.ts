import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LoadBalancerClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  InboundNatRulesCreateOrUpdateInput,
  LoadBalancersGetInput,
  MCP_TOOLS,
  ProbesGetInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const LOAD_BALANCER = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb",
  location: "westus",
  name: "lb",
  type: "Microsoft.Network/loadBalancers",
  sku: { name: "Basic" },
  properties: {
    provisioningState: "Succeeded",
    backendAddressPools: [{ id: "be-lb", name: "be-lb", properties: { provisioningState: "Succeeded" } }],
    frontendIPConfigurations: [{ id: "fe-lb", name: "fe-lb", properties: { privateIPAddress: "10.0.1.4" } }],
    probes: [{ id: "probe-lb", name: "probe-lb", properties: { protocol: "Http", port: 80 } }],
  },
};

const PROBE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/probes/probe-lb",
  name: "probe-lb",
  properties: { intervalInSeconds: 15, numberOfProbes: 2, port: 80, protocol: "Http", requestPath: "healthcheck.aspx" },
};

const NAT_RULE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/inboundNatRules/natRule1.1",
  name: "natRule1.1",
  properties: { backendPort: 3389, frontendPort: 3390, protocol: "Tcp", idleTimeoutInMinutes: 4 },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 19 load balancer operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(19);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const base =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers")).toBe(true);
    expect(keys.has(`GET ${base}`)).toBe(true);
    expect(keys.has(`DELETE ${base}/{loadBalancerName}`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}`)).toBe(true);
    expect(keys.has(`PATCH ${base}/{loadBalancerName}`)).toBe(true);
    expect(keys.has(`PUT ${base}/{loadBalancerName}`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/backendAddressPools`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/frontendIPConfigurations`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`)).toBe(
      true
    );
    expect(keys.has(`GET ${base}/{loadBalancerName}/inboundNatRules`)).toBe(true);
    expect(keys.has(`DELETE ${base}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`)).toBe(true);
    expect(keys.has(`PUT ${base}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/loadBalancingRules`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/networkInterfaces`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/probes`)).toBe(true);
    expect(keys.has(`GET ${base}/{loadBalancerName}/probes/{probeName}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("load_balancer_probes_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        loadBalancerName: "lb",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, encoded dots and CRLF", () => {
    expect(sanitizePathParam("rg1/lb")).toBe("rg1/lb");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("LoadBalancerClient", () => {
  test("listAll calls the subscription-wide endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [LOAD_BALANCER], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("lb");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
  });

  test("list scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [LOAD_BALANCER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers"
    );
  });

  test("get forwards the $expand query parameter", async () => {
    const mock = makeFetch([jsonResponse(LOAD_BALANCER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      expand: "properties",
    });

    expect(result?.sku?.name).toBe("Basic");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb");
    expect(url.searchParams.get("$expand")).toBe("properties");
  });

  test("delete accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", loadBalancerName: "lb" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls.length).toBe(1);
  });

  test("createOrUpdate PUTs the JSON body with a content type", async () => {
    const mock = makeFetch([jsonResponse(LOAD_BALANCER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body: { location: "eastus", properties: {} },
    });

    expect(result?.name).toBe("lb");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ location: "eastus", properties: {} }));
    expect(call?.headers["content-type"]).toBe("application/json");
  });

  test("updateTags PATCHes the tags object", async () => {
    const mock = makeFetch([jsonResponse({ ...LOAD_BALANCER, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateTags({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body: { tags: { tag1: "value1" } },
    });

    expect(result?.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("getProbe returns the probe resource", async () => {
    const mock = makeFetch([jsonResponse(PROBE)]);
    const client = new LoadBalancerClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getProbe({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      name: "probe-lb",
    });

    expect(result?.properties?.protocol).toBe("Http");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/probes/probe-lb"
    );
  });

  test("createOrUpdateInboundNatRule sends the nat rule body", async () => {
    const mock = makeFetch([jsonResponse(NAT_RULE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateInboundNatRule({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      inboundNatRuleName: "natRule1.1",
      body: { properties: { backendPort: 3389, frontendPort: 3390, protocol: "Tcp" } },
    });

    expect(result?.name).toBe("natRule1.1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("3389");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [LOAD_BALANCER] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listProbes({ subscriptionId: "sub-1", resourceGroupName: "rg1", loadBalancerName: "lb" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up with ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listNetworkInterfaces({ subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb" }))
      .rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("load_balancer_probes_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(PROBE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "load_balancer_probes_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      name: "probe-lb",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(PROBE);
    expect(mock.calls.length).toBe(1);
  });

  test("load_balancers_get handler rejects an unknown property", async () => {
    const mock = makeFetch([jsonResponse(LOAD_BALANCER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "load_balancers_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb", extra: 1 }).success).toBe(false);
    expect(mock.calls.length).toBe(0);
  });

  test("load_balancers_delete handler resolves a 204 and reports deletion", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "load_balancers_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("inbound_nat_rules_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(NAT_RULE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "inbound_nat_rules_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      loadBalancerName: "lb",
      inboundNatRuleName: "natRule1.1",
      body: { properties: { backendPort: 3389, frontendPort: 3390, protocol: "Tcp" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("3390");
  });

  test("backend_address_pools_list handler returns the pool list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "be-lb" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "backend_address_pools_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb" });
    expect(result).toEqual({ value: [{ name: "be-lb" }] });
  });

  test("load_balancers_list_all handler returns the subscription list", async () => {
    const mock = makeFetch([jsonResponse({ value: [LOAD_BALANCER] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "load_balancers_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "s" });
    expect(result).toEqual({ value: [LOAD_BALANCER] });
  });
});

describe("Zod schemas", () => {
  test("LoadBalancersGetInput rejects unknown properties", () => {
    expect(
      LoadBalancersGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb", unexpected: true })
        .success
    ).toBe(false);
  });

  test("ProbesGetInput rejects an empty name", () => {
    expect(
      ProbesGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb", name: "" }).success
    ).toBe(false);
  });

  test("InboundNatRulesCreateOrUpdateInput requires the body", () => {
    expect(
      InboundNatRulesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        loadBalancerName: "lb",
        inboundNatRuleName: "natRule1.1",
      }).success
    ).toBe(false);
    expect(
      InboundNatRulesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        loadBalancerName: "lb",
        inboundNatRuleName: "natRule1.1",
        body: { properties: { backendPort: 3389 } },
      }).success
    ).toBe(true);
  });
});
