import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const sub = "subid";
const rg = "rg1";
const vnet = "test-vnet";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`);
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualNetworks hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const result = await client.listVirtualNetworks();
    expect(result.value).toEqual([{ name: "vnet1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${sub}/providers/Microsoft.Network/virtualNetworks`);
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVirtualNetwork encodes path segments and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: vnet }));
    const client = createClient({ fetch, subscriptionId: sub, apiVersion: "2019-07-01" });
    await client.getVirtualNetwork({ resourceGroupName: "rg 1", virtualNetworkName: vnet, expand: "subnets" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks/${vnet}`
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("createOrUpdateVirtualNetwork sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: vnet }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const body = { location: "westus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } };
    const result = await client.createOrUpdateVirtualNetwork({
      resourceGroupName: rg,
      virtualNetworkName: vnet,
      body,
    });
    expect(result.name).toBe(vnet);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateVirtualNetworkTags patches the tags envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    await client.updateVirtualNetworkTags({ resourceGroupName: rg, virtualNetworkName: vnet, tags: { tag1: "value1" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteSubnet resolves on a 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    await expect(
      client.deleteSubnet({ resourceGroupName: rg, virtualNetworkName: vnet, subnetName: "subnet1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain("/subnets/subnet1?");
  });

  test("checkIpAddressAvailability forwards the ipAddress query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false, availableIPAddresses: ["10.0.1.5"] }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const result = await client.checkIpAddressAvailability({
      resourceGroupName: rg,
      virtualNetworkName: vnet,
      ipAddress: "10.0.1.4",
    });
    expect(result.available).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("prepareNetworkPolicies posts the policy configuration payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 202));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    await client.prepareNetworkPolicies({
      resourceGroupName: rg,
      virtualNetworkName: vnet,
      subnetName: "subnet1",
      serviceName: "Microsoft.Sql",
      networkIntentPolicyConfigurations: [{ networkIntentPolicyName: "policy1" }],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/PrepareNetworkPolicies?");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      serviceName: "Microsoft.Sql",
      networkIntentPolicyConfigurations: [{ networkIntentPolicyName: "policy1" }],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: sub, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVirtualNetworks()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: sub, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVirtualNetworks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: sub, maxRetries: 3 });
    await expect(client.listSubnets({ resourceGroupName: rg, virtualNetworkName: vnet })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: sub, maxRetries: 0 });
    await expect(client.listVirtualNetworks()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: sub, maxRetries: 0 });
    await expect(client.listVirtualNetworks({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: sub, maxRetries: 0, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listVirtualNetworks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSubnets({ resourceGroupName: rg, virtualNetworkName: vnet })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: sub }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) {
      throw new Error("virtual_networks_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: rg });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"vnet1\"}]}");
    expect(calls[0]?.url).toContain(`/resourceGroups/${rg}/providers/Microsoft.Network/virtualNetworks?`);
  });

  test("subnets_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: sub }));
    const invalid = await server.callTool("subnets_get", { resourceGroupName: rg });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subnets_get", {
      resourceGroupName: rg,
      virtualNetworkName: vnet,
      subnetName: "subnet1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("virtual_network_peerings_delete returns ok for an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: sub }));
    const result = await server.callTool("virtual_network_peerings_delete", {
      resourceGroupName: rg,
      virtualNetworkName: vnet,
      virtualNetworkPeeringName: "peer",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
