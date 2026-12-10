import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const NIC = "test-nic";
const NIC_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces`;
const NIC_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`POST ${NIC_TEMPLATE}/{networkInterfaceName}/effectiveRouteTable`);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces`);
    expect(keys).toContain(`PATCH ${NIC_TEMPLATE}/{networkInterfaceName}`);
    expect(keys).toContain(`GET ${NIC_TEMPLATE}/{networkInterfaceName}/loadBalancers`);
  });
});

describe("OrchidClient", () => {
  test("listNetworkInterfacesInSubscription sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: `${NIC_BASE}/${NIC}`, name: NIC, location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listNetworkInterfacesInSubscription()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkInterfaces scopes the request to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listNetworkInterfaces(RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(NIC_BASE);
  });

  test("getNetworkInterface forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NIC }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.getNetworkInterface(RG, NIC, { expand: "networkSecurityGroup" });
    expect(result.name).toBe(NIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${NIC_BASE}/${NIC}`);
    expect(url.searchParams.get("$expand")).toBe("networkSecurityGroup");
  });

  test("createOrUpdateNetworkInterface PUTs the JSON body", async () => {
    const body = { location: "eastus", properties: { enableIPForwarding: true } };
    const { fetch, calls } = mockFetch(() => json({ id: `${NIC_BASE}/${NIC}`, name: NIC }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateNetworkInterface(RG, NIC, body);
    expect(result.name).toBe(NIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateNetworkInterfaceTags PATCHes the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NIC, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const updated = await client.updateNetworkInterfaceTags(RG, NIC, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkInterface resolves on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteNetworkInterface(RG, NIC)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}`);
  });

  test("effective route table and security groups POST to their sub-resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/effectiveRouteTable") ? json({ value: [{ nextHopType: "Internet" }] }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const routes = await client.getEffectiveRouteTable(RG, NIC);
    expect(routes.value?.[0]?.nextHopType).toBe("Internet");
    await client.listEffectiveNetworkSecurityGroups(RG, NIC);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}/effectiveRouteTable`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}/effectiveNetworkSecurityGroups`);
  });

  test("ip configuration and load balancer listings address nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ipConfigurations/ipconfig1")
        ? json({ name: "ipconfig1", properties: { primary: true } })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listIpConfigurations(RG, NIC);
    const config = await client.getIpConfiguration(RG, NIC, "ipconfig1");
    expect(config.properties?.primary).toBe(true);
    await client.listLoadBalancers(RG, NIC);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}/ipConfigurations`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}/ipConfigurations/ipconfig1`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}/loadBalancers`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNetworkInterfacesInSubscription(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await capture(client.listNetworkInterfacesInSubscription());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    const error = await capture(client.listNetworkInterfaces(RG));
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(401);
    expect(unauthorized.calls).toHaveLength(1);
  });

  test("rejects malformed JSON from a 2xx response", async () => {
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await capture(broken.listNetworkInterfaces(RG));
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).message).toBe("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path segments and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listNetworkInterfaces(RG)).toThrow("subscriptionId");
    expect(() => client.getNetworkInterface(RG, "..%2Fescape", { subscriptionId: SUB })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_interfaces_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NIC }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_get");
    if (!tool) {
      throw new Error("network_interfaces_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, networkInterfaceName: NIC });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: NIC }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NIC_BASE}/${NIC}`);
  });

  test("network_interfaces_update_tags validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("network_interfaces_update_tags", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("network_interfaces_update_tags", {
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      body: { tags: { tag1: "value1" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
