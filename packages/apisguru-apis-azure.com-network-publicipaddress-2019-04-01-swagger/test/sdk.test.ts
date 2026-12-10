import { describe, expect, test } from "bun:test";
import { ApiError, PublicIPAddressesClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateOrUpdateInput,
  MCP_TOOLS,
  createCreateOrUpdateTool,
  createDeleteTool,
  createGetTool,
  createListAllTool,
  createListTool,
  createUpdateTagsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SAMPLE_ITEM = {
  name: "testDNS-ip",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/testDNS-ip",
  location: "westus",
  type: "Microsoft.Network/publicIPAddresses",
  properties: {
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
    idleTimeoutInMinutes: 4,
    ipAddress: "40.85.154.247",
  },
};

const SAMPLE_LIST = { value: [SAMPLE_ITEM] };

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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SUB = "00000000-0000-0000-0000-000000000000";

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all six spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(sdkKeys.size).toBe(6);
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("PublicIPAddressesClient", () => {
  test("listAll builds the subscription-wide URL with api-version", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.listAll();

    expect(result.value?.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/publicIPAddresses`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("list scopes to a resource group", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = new PublicIPAddressesClient({ fetch: mock.fetch });
    await client.list({ subscriptionId: SUB, resourceGroupName: "rg1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses`
    );
  });

  test("get passes $expand and returns the resource", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ITEM)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.get({
      resourceGroupName: "rg1",
      publicIpAddressName: "testDNS-ip",
      expand: "ipConfiguration",
    });

    expect(result.name).toBe("testDNS-ip");
    expect(result.properties?.publicIPAddressVersion).toBe("IPv4");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/testDNS-ip`
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
  });

  test("delete handles a 202 accepted response with no body", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    await client.delete({ resourceGroupName: "rg1", publicIpAddressName: "test-ip" });

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("updateTags sends a PATCH body", async () => {
    const mock = makeFetch([jsonResponse({ ...SAMPLE_ITEM, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.updateTags({
      resourceGroupName: "rg1",
      publicIpAddressName: "test-ip",
      body: { tags: { tag1: "value1" } },
    });

    expect(result.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdate sends a PUT body and returns the created resource", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ITEM, 201)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.createOrUpdate({
      resourceGroupName: "rg1",
      publicIpAddressName: "test-ip",
      body: { location: "westus", properties: { publicIPAllocationMethod: "Dynamic" } },
    });

    expect(result.location).toBe("westus");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").location).toBe("westus");
  });

  test("retries a 429 response honoring Retry-After", async () => {
    const mock = makeFetch([jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" }), jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 });
    const result = await client.listAll();

    expect(result.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before succeeding", async () => {
    const mock = makeFetch([jsonResponse({}, 503), jsonResponse({}, 503), jsonResponse(SAMPLE_ITEM)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get({ resourceGroupName: "rg1", publicIpAddressName: "ip" });

    expect(result.name).toBe("testDNS-ip");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 });

    await expect(client.get({ resourceGroupName: "rg1", publicIpAddressName: "nope" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on malformed JSON for a 200 response", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });

    await expect(client.listAll()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription id before any request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll()).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks path traversal in path parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ITEM)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });

    await expect(
      client.get({ resourceGroupName: "../evil", publicIpAddressName: "ip" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB,
      headers: { "X-Test": "abc\r\nInjected: 1" },
    });

    await expect(client.listAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("list_all tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const tool = createListAllTool({ fetch: mock.fetch, subscriptionId: SUB });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.length).toBe(1);
    expect(mock.calls.length).toBe(1);
  });

  test("list tool forwards the resource group", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const tool = createListTool({ fetch: mock.fetch, subscriptionId: SUB });
    await tool.handler({ resourceGroupName: "rg1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg1/");
  });

  test("get tool returns the resource", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ITEM)]);
    const tool = createGetTool({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await tool.handler({ resourceGroupName: "rg1", publicIpAddressName: "testDNS-ip" });

    expect(result.properties?.ipAddress).toBe("40.85.154.247");
    expect(findTool("public_ip_addresses_get")?.operationId).toBe("PublicIPAddresses_Get");
  });

  test("delete tool completes against a 204 response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createDeleteTool({ fetch: mock.fetch, subscriptionId: SUB });
    await tool.handler({ resourceGroupName: "rg1", publicIpAddressName: "test-ip" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("update_tags tool sends the tags body", async () => {
    const mock = makeFetch([jsonResponse({ ...SAMPLE_ITEM, tags: { env: "prod" } })]);
    const tool = createUpdateTagsTool({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await tool.handler({
      resourceGroupName: "rg1",
      publicIpAddressName: "test-ip",
      body: { tags: { env: "prod" } },
    });

    expect(result.tags?.env).toBe("prod");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("create_or_update tool sends the resource body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ITEM, 200)]);
    const tool = createCreateOrUpdateTool({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await tool.handler({
      resourceGroupName: "rg1",
      publicIpAddressName: "test-ip",
      body: { location: "eastus", sku: { name: "Standard" } },
    });

    expect(result.name).toBe("testDNS-ip");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").sku).toEqual({ name: "Standard" });
  });

  test("schemas reject empty names and unknown properties", () => {
    expect(CreateOrUpdateInput.safeParse({ resourceGroupName: "rg1", publicIpAddressName: "ip" }).success).toBe(
      false
    );
    expect(
      CreateOrUpdateInput.safeParse({
        resourceGroupName: "",
        publicIpAddressName: "ip",
        body: {},
      }).success
    ).toBe(false);
    expect(
      CreateOrUpdateInput.safeParse({
        resourceGroupName: "rg1",
        publicIpAddressName: "ip",
        body: {},
        unexpected: true,
      }).success
    ).toBe(false);
  });
});
