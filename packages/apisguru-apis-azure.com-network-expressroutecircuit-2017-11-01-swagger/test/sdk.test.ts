import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCircuitClient,
  SDK_ENDPOINTS,
  createClient,
  type CircuitParams,
  type DevicePathParams,
  type ResourceGroupParams,
} from "../src/client.js";
import {
  AuthorizationInput,
  CircuitInput,
  DevicePathInput,
  MCP_TOOLS,
  PeeringInput,
  SubscriptionInput,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CIRCUIT = {
  name: "er1",
  id: "/subscriptions/subid/resourceGroups/ertest/providers/Microsoft.Network/expressRouteCircuits/er1",
  location: "brazilsouth",
  type: "Microsoft.Network/expressRouteCircuits",
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  properties: {
    serviceKey: "0b392c2e-1e9d-46d7-b5e0-9ce90ca6b60c",
    provisioningState: "Failed",
    circuitProvisioningState: "Enabled",
  },
};

const BASE = "https://management.azure.com";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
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

function params(): CircuitParams {
  return { subscriptionId: "subid", resourceGroupName: "ertest", circuitName: "er1" };
}

function groupParams(): ResourceGroupParams {
  return { subscriptionId: "subid", resourceGroupName: "ertest" };
}

function deviceParams(): DevicePathParams {
  return { ...params(), peeringName: "AzurePrivatePeering", devicePath: "primary" };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 20 spec operations uniquely", () => {
    expect(SDK_ENDPOINTS.length).toBe(20);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(20);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits")
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one-to-one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });
});

describe("ExpressRouteCircuitClient", () => {
  test("appends api-version and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCircuit({
      subscriptionId: "subid",
      resourceGroupName: "rg with space",
      circuitName: "er1",
    });

    expect(result.name).toBe("er1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%20with%20space/providers/Microsoft.Network/expressRouteCircuits/er1"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
  });

  test("respects a custom baseUrl and apiVersion", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new ExpressRouteCircuitClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
      apiVersion: "2020-01-01",
    });
    const result = await client.listAllCircuits({ subscriptionId: "s1" });
    expect(result.value).toEqual([]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends JSON bodies for PUT and PATCH", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT, 201), jsonResponse(CIRCUIT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateCircuit(params(), {
      location: "brazilsouth",
      sku: { name: "Standard_MeteredData" },
    });
    await client.updateCircuitTags(params(), { tags: { tag1: "value1" } });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      location: "brazilsouth",
      sku: { name: "Standard_MeteredData" },
    });
    expect(mock.calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("POST arp table request uses the device path segment", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ age: 1, interface: "TenGigabitEthernet" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listArpTable(deviceParams());

    expect(result.value?.[0]?.interface).toBe("TenGigabitEthernet");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(
      new URL(call?.url ?? "").pathname.endsWith("/peerings/AzurePrivatePeering/arpTables/primary")
    ).toBe(true);
  });

  test("POST routes table summary request hits its own path", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ neighbor: "10.0.0.1", as: 65000 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRoutesTableSummary(deviceParams());
    expect(result.value?.[0]?.as).toBe(65000);
    expect(
      new URL(mock.calls[0]?.url ?? "").pathname.endsWith(
        "/peerings/AzurePrivatePeering/routeTablesSummary/primary"
      )
    ).toBe(true);
  });

  test("DELETE resolves with no body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteCircuit(params());
    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(CIRCUIT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCircuit(params());
    expect(result.name).toBe("er1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listCircuits(groupParams());
    expect(result.value).toEqual([]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await expect(client.getCircuit(params())).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on malformed JSON with a 200 status", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await expect(client.getCircuitStats(params())).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT)]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.getCircuit({ subscriptionId: "", resourceGroupName: "rg", circuitName: "er1" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-ms-client": "a\r\nb" } });
    await expect(client.getCircuit(params())).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT)]);
    expect(findTool("express_route_circuits_get")).toBeDefined();
    const wired = createMcpTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "express_route_circuits_get"
    );
    expect(wired).toBeDefined();
    const parsed = wired?.inputSchema.safeParse(params());
    expect(parsed?.success).toBe(true);
    if (!parsed?.success || !wired) return;

    const result = (await wired.handler(parsed.data)) as { name?: string };
    expect(result.name).toBe("er1");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-11-01");
  });

  test("list tool returns the collection payload", async () => {
    const mock = makeFetch([jsonResponse({ value: [CIRCUIT], nextLink: "https://next" })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "express_route_circuits_list"
    );
    expect(tool).toBeDefined();
    const result = (await tool?.handler(groupParams())) as {
      value?: unknown[];
      nextLink?: string;
    };
    expect(result.value?.length).toBe(1);
    expect(result.nextLink).toBe("https://next");
  });

  test("schemas reject empty required strings and unknown properties", () => {
    expect(SubscriptionInput.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(CircuitInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg" }).success).toBe(
      false
    );
    expect(AuthorizationInput.safeParse({ ...params(), authorizationName: "auth1" }).success).toBe(
      true
    );
    expect(PeeringInput.safeParse({ ...params(), peeringName: "p1", extra: 1 }).success).toBe(false);
    expect(
      DevicePathInput.safeParse({ ...params(), peeringName: "p1", devicePath: "primary" }).success
    ).toBe(true);
  });

  test("handler rejects input that fails schema validation", async () => {
    const tool = findTool("express_route_circuits_get_stats");
    expect(tool).toBeDefined();
    await expect(tool?.handler({ subscriptionId: "s" })).rejects.toThrow();
  });
});
