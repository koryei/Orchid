import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitStats,
  type FetchLike,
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

const CIRCUIT: ExpressRouteCircuit = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName",
  location: "westus",
  name: "circuitName",
  properties: { circuitProvisioningState: "Enabled", provisioningState: "Succeeded" },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
  type: "Microsoft.Network/expressRouteCircuits",
};

const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 537408,
  primarybytesOut: 44032550,
  secondarybytesIn: 0,
  secondarybytesOut: 39002500,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the ExpressRoute Circuit spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("expressRouteCircuitsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      circuitName: "circuitName",
    });
    expect(result).toEqual(CIRCUIT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/expressRouteCircuits/circuitName"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expressRouteCircuitsCreateOrUpdate sends PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCircuitsCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "c1" },
      CIRCUIT
    );
    expect(result).toEqual(CIRCUIT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CIRCUIT);
  });

  test("expressRouteCircuitsUpdateTags issues PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CIRCUIT, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsUpdateTags(
      { subscriptionId: "sub", resourceGroupName: "ertest", circuitName: "er1" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("expressRouteCircuitsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      circuitName: "c1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("expressRouteCircuitsListArpTable POSTs on the arpTables device path", async () => {
    const payload = {
      value: [{ age: 0, interface: "Microsoft", ipAddress: "1.1.1.1", macAddress: "aa" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsListArpTable({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      circuitName: "c1",
      peeringName: "AzurePrivatePeering",
      devicePath: "device/0",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/c1/peerings/AzurePrivatePeering/arpTables/device%2F0"
    );
  });

  test("expressRouteCircuitsGetStats and GetPeeringStats hit their stats paths", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "c1" };
    expect(await client.expressRouteCircuitsGetStats(base)).toEqual(STATS);
    expect(await client.expressRouteCircuitsGetPeeringStats({ ...base, peeringName: "p1" })).toEqual(
      STATS
    );
    const urls = calls.map((call) => new URL(call.url).pathname);
    expect(urls[0]?.endsWith("/expressRouteCircuits/c1/stats")).toBe(true);
    expect(urls[1]?.endsWith("/peerings/p1/stats")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.expressRouteCircuitsGet({
        subscriptionId: "s",
        resourceGroupName: "rg",
        circuitName: "c",
      })
    ).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteCircuitsList({ subscriptionId: "s", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteServiceProvidersList({ subscriptionId: "s" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() =>
      client.expressRouteCircuitsGet({
        subscriptionId: "",
        resourceGroupName: "rg",
        circuitName: "c",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow(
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
      client.expressRouteCircuitsList(
        { subscriptionId: "s", resourceGroupName: "rg" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_circuits_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      circuitName: "circuitName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_circuits_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      circuitName: "c",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update serializes the body and delete returns null text", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CIRCUIT, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("express_route_circuits_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      circuitName: "c1",
      body: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    const deleted = await server.callTool("express_route_circuits_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      circuitName: "c1",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listTools exposes every tool and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(STATS)).fetch }));
    expect(server.listTools()).toHaveLength(23);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const stats = await server.callTool("express_route_circuits_get_stats", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      circuitName: "c1",
    });
    expect(stats.isError).toBeUndefined();
    expect(stats.content[0]?.text).toBe(JSON.stringify(STATS));
  });
});
