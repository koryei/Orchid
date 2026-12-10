import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BACKEND_POOL,
  CHILD_NAME,
  FRONTEND,
  LB,
  LB_LIST,
  LB_NAME,
  LB_PATH,
  LB_RULE,
  NAT_RULE,
  NIC_LIST,
  PROBE,
  RESOURCE_GROUP,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const LB_PARAMS = { resourceGroupName: RESOURCE_GROUP, loadBalancerName: LB_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(19);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
    );
  });
});

describe("OrchidClient", () => {
  test("listAllLoadBalancers hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllLoadBalancers();
    expect(result).toEqual(LB_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/loadBalancers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listLoadBalancers scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listLoadBalancers(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/loadBalancers`
    );
  });

  test("getLoadBalancer interpolates path parameters and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(LB));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getLoadBalancer(LB_PARAMS, { expand: "properties" });
    expect(result.sku).toEqual({ name: "Basic" });
    expect(calls[0]?.url.pathname).toBe(LB_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("properties");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateLoadBalancer sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(LB, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateLoadBalancer(LB_PARAMS, {
      location: "westus",
      sku: { name: "Basic" },
    });
    expect(created.name).toBe(LB_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Basic" } });
  });

  test("updateLoadBalancerTags uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(LB, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateLoadBalancerTags(LB_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("westus");
    const deleted = await client.deleteLoadBalancer(LB_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("child collection listings resolve their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/backendAddressPools")) return json({ value: [BACKEND_POOL] });
      if (path.endsWith("/frontendIPConfigurations")) return json({ value: [FRONTEND] });
      if (path.endsWith("/inboundNatRules")) return json({ value: [NAT_RULE] });
      if (path.endsWith("/loadBalancingRules")) return json({ value: [LB_RULE] });
      if (path.endsWith("/networkInterfaces")) return json(NIC_LIST);
      return json({ value: [PROBE] });
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const pools = await client.listBackendAddressPools(LB_PARAMS);
    expect(pools.value?.[0]?.name).toBe(CHILD_NAME);
    await client.listFrontendIPConfigurations(LB_PARAMS);
    await client.listInboundNatRules(LB_PARAMS);
    await client.listLoadBalancingRules(LB_PARAMS);
    const nics = await client.listNetworkInterfaces(LB_PARAMS);
    expect(nics.value?.[0]?.name).toBe("nic1");
    const probes = await client.listProbes(LB_PARAMS);
    expect(probes.value?.[0]?.properties?.protocol).toBe("Http");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${LB_PATH}/backendAddressPools`,
      `${LB_PATH}/frontendIPConfigurations`,
      `${LB_PATH}/inboundNatRules`,
      `${LB_PATH}/loadBalancingRules`,
      `${LB_PATH}/networkInterfaces`,
      `${LB_PATH}/probes`,
    ]);
  });

  test("child resource reads and writes target the named sub-resource", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (init?.method === "PUT") return json(NAT_RULE, 201);
      if (url.pathname.includes("backendAddressPools")) return json(BACKEND_POOL);
      if (url.pathname.includes("frontendIPConfigurations")) return json(FRONTEND);
      if (url.pathname.includes("loadBalancingRules")) return json(LB_RULE);
      if (url.pathname.includes("probes")) return json(PROBE);
      return json(NAT_RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const child = { ...LB_PARAMS, name: CHILD_NAME } as const;
    expect((await client.getBackendAddressPool(child)).name).toBe(CHILD_NAME);
    expect((await client.getFrontendIPConfiguration(child)).name).toBe(CHILD_NAME);
    expect((await client.getInboundNatRule(child, { expand: "x" })).name).toBe(CHILD_NAME);
    expect((await client.createOrUpdateInboundNatRule(child, NAT_RULE)).name).toBe(CHILD_NAME);
    expect((await client.getLoadBalancingRule(child)).name).toBe(CHILD_NAME);
    expect((await client.getProbe(child)).name).toBe(CHILD_NAME);
    await client.deleteInboundNatRule(child);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "PUT", "GET", "GET", "DELETE"]);
    expect(calls[2]?.url.searchParams.get("$expand")).toBe("x");
    expect(calls[6]?.url.pathname).toBe(`${LB_PATH}/inboundNatRules/${CHILD_NAME}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(LB)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLoadBalancer(LB_PARAMS)).resolves.toEqual(LB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getLoadBalancer(LB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/loadBalancers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllLoadBalancers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(LB));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getLoadBalancer(LB_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
  });

  test("load_balancers_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(LB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list_all");
    if (!tool) {
      throw new Error("load_balancers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LB_LIST));
  });

  test("load_balancers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("load_balancers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      loadBalancerName: LB_NAME,
      expand: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("load_balancers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      loadBalancerName: LB_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update tags and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(LB)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, loadBalancerName: LB_NAME };
    const created = await server.callTool("load_balancers_create_or_update", {
      ...base,
      loadBalancer: { location: "westus", sku: { name: "Standard" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(LB_NAME);
    const updated = await server.callTool("load_balancers_update_tags", { ...base, tags: { a: "b" } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("load_balancers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("child tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/probes")) return json({ value: [PROBE] });
      if (path.endsWith("/inboundNatRules")) return json({ value: [NAT_RULE] });
      return json(NAT_RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      loadBalancerName: LB_NAME,
    };
    const probes = await server.callTool("load_balancer_probes_list", base);
    expect(probes.isError).toBeUndefined();
    const natRules = await server.callTool("inbound_nat_rules_list", base);
    expect(natRules.isError).toBeUndefined();
    const created = await server.callTool("inbound_nat_rules_create_or_update", {
      ...base,
      name: CHILD_NAME,
      inboundNatRule: NAT_RULE,
    });
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${LB_PATH}/probes`,
      `${LB_PATH}/inboundNatRules`,
      `${LB_PATH}/inboundNatRules/${CHILD_NAME}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
