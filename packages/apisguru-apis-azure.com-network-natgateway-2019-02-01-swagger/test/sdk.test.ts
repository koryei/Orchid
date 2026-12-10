import { describe, expect, test } from "bun:test";
import { ApiError, NatGatewaysClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateOrUpdateInput,
  GetInput,
  MCP_TOOLS,
  UpdateTagsInput,
  createGetTool,
  createListAllTool,
  createUpdateTagsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
}

const NAT_GATEWAY = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/natGateways/test-natGateway",
  location: "westus",
  name: "test-natGateway",
  properties: {
    idleTimeoutInMinutes: 5,
    provisioningState: "Succeeded",
    publicIpAddresses: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/PublicIpAddress1",
      },
    ],
    publicIpPrefixes: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/PublicIpPrefix1",
      },
    ],
    subnets: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/subnets/subnet1",
      },
    ],
  },
  sku: { name: "Standard" },
  type: "Microsoft.Network/natGateways",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: String(input), method: init?.method ?? "GET", body });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all six NatGateways operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
      ].sort()
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
    expect(findTool("nat_gateways_get")?.method).toBe("GET");
  });
});

describe("NatGatewaysClient", () => {
  test("listAll builds the subscription-scoped URL with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [NAT_GATEWAY] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAll({ subscriptionId: "subid" });

    expect(result.value?.[0]?.name).toBe("test-natGateway");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/natGateways");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
  });

  test("list scopes to a resource group and honours an apiVersion override", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.list({ subscriptionId: "subid", resourceGroupName: "rg1", apiVersion: "2020-01-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/natGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("get passes $expand and encodes path segments", async () => {
    const mock = makeFetch([jsonResponse(NAT_GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "rg 1",
      natGatewayName: "test-natGateway",
      expand: "subnets",
    });

    expect(result.sku?.name).toBe("Standard");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/natGateways/test-natGateway"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("delete handles a 204 response without a body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.delete({ subscriptionId: "subid", resourceGroupName: "rg1", natGatewayName: "ng" })
    ).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("updateTags sends a PATCH body", async () => {
    const mock = makeFetch([jsonResponse({ ...NAT_GATEWAY, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "ng",
      body: { tags: { tag1: "value1" } },
    });

    expect(result.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdate sends a PUT body and returns the created resource", async () => {
    const mock = makeFetch([jsonResponse(NAT_GATEWAY, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "test-natGateway",
      body: { location: "westus", sku: { name: "Standard" } },
    });

    expect(result.id).toContain("natGateways/test-natGateway");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").location).toBe("westus");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(NAT_GATEWAY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "ng",
    });

    expect(result.name).toBe("test-natGateway");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ value: [NAT_GATEWAY] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAll({ subscriptionId: "subid" });

    expect(result.value?.[0]?.name).toBe("test-natGateway");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.get({ subscriptionId: "subid", resourceGroupName: "rg1", natGatewayName: "ng" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAll({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new NatGatewaysClient({ fetch: mock.fetch });

    await expect(client.listAll({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("nat_gateways_list_all handler calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ value: [NAT_GATEWAY] })]);
    const tool = createListAllTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ subscriptionId: "subid" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(Array.isArray((result as { value?: unknown[] }).value)).toBe(true);
    expect(mock.calls.length).toBe(1);
  });

  test("nat_gateways_get handler forwards expand", async () => {
    const mock = makeFetch([jsonResponse(NAT_GATEWAY)]);
    const tool = createGetTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "ng",
      expand: "subnets",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect((result as { name?: string }).name).toBe("test-natGateway");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("subnets");
  });

  test("nat_gateways_update_tags handler sends the tags body", async () => {
    const mock = makeFetch([jsonResponse({ ...NAT_GATEWAY, tags: { tag2: "value2" } })]);
    const tool = createUpdateTagsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "ng",
      body: { tags: { tag2: "value2" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect((result as { tags?: Record<string, string> }).tags?.tag2).toBe("value2");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("schemas reject empty ids and unknown properties", () => {
    expect(GetInput.safeParse({ subscriptionId: "", resourceGroupName: "rg", natGatewayName: "n" }).success).toBe(false);
    expect(
      GetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", natGatewayName: "n", unexpected: true }).success
    ).toBe(false);
    expect(UpdateTagsInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", natGatewayName: "n" }).success).toBe(
      false
    );
    expect(
      CreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        natGatewayName: "n",
        body: { location: "westus" },
      }).success
    ).toBe(true);
  });
});
