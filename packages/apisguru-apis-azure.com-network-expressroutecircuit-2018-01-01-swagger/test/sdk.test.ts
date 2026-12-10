import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCircuitClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitStats,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/er1",
  location: "brazilsouth",
  name: "er1",
  tags: { tag1: "value1" },
  type: "Microsoft.Network/expressRouteCircuits",
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
  properties: {
    circuitProvisioningState: "Enabled",
    serviceKey: "0b392c2e-1e9d-46d7-b5e0-9ce90ca6b60c",
    serviceProviderProvisioningState: "NotProvisioned",
  },
};

const CIRCUIT_LIST: ExpressRouteCircuitListResult = { value: [CIRCUIT] };
const STATS: ExpressRouteCircuitStats = { primarybytesIn: 10, primarybytesOut: 20 };

const CIRCUIT_REF = { subscriptionId: "sub", resourceGroupName: "rg", circuitName: "er1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}"
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
  });
});

describe("ExpressRouteCircuitClient", () => {
  test("list all circuits hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT_LIST));
    const client = new ExpressRouteCircuitClient({ fetch });
    const result = await client.expressRouteCircuitsListAll("sub");
    expect(result).toEqual(CIRCUIT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/expressRouteCircuits");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and the bearer token is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCircuitsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      circuitName: "er 1",
    });
    expect(result).toEqual(CIRCUIT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/expressRouteCircuits/er%201"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("PATCH update tags sends a JSON body and returns the circuit", async () => {
    const updated = { ...CIRCUIT, tags: { tag2: "value2" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new ExpressRouteCircuitClient({ fetch });
    const result = await client.expressRouteCircuitsUpdateTags(CIRCUIT_REF, { tags: { tag2: "value2" } });
    expect(result.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("PUT create-or-update and DELETE tolerate empty responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CIRCUIT, 201) : new Response(null, { status: 204 })
    );
    const client = new ExpressRouteCircuitClient({ fetch });
    const created = await client.expressRouteCircuitsCreateOrUpdate(CIRCUIT_REF, CIRCUIT);
    expect(created.name).toBe("er1");
    const deleted = await client.expressRouteCircuitsDelete(CIRCUIT_REF);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("peering table POSTs use their dedicated path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ ipAddress: "10.0.0.1" }] }));
    const client = new ExpressRouteCircuitClient({ fetch });
    const ref = { ...CIRCUIT_REF, peeringName: "AzurePrivatePeering", devicePath: "primary" };
    await client.expressRouteCircuitsListArpTable(ref);
    await client.expressRouteCircuitsListRoutesTable(ref);
    await client.expressRouteCircuitsListRoutesTableSummary(ref);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]?.endsWith("/peerings/AzurePrivatePeering/arpTables/primary")).toBe(true);
    expect(paths[1]?.endsWith("/peerings/AzurePrivatePeering/routeTables/primary")).toBe(true);
    expect(paths[2]?.endsWith("/peerings/AzurePrivatePeering/routeTablesSummary/primary")).toBe(true);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("stats endpoints read the circuit and peering stats", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new ExpressRouteCircuitClient({ fetch });
    expect(await client.expressRouteCircuitsGetStats(CIRCUIT_REF)).toEqual(STATS);
    expect(
      await client.expressRouteCircuitsGetPeeringStats({ ...CIRCUIT_REF, peeringName: "AzurePublicPeering" })
    ).toEqual(STATS);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/expressRouteCircuits/er1/stats")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/peerings/AzurePublicPeering/stats")).toBe(true);
  });

  test("service providers and scoped listings target the right collections", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ExpressRouteCircuitClient({ fetch });
    await client.expressRouteServiceProvidersList("sub");
    await client.expressRouteCircuitsList("sub", "rg");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits"
    );
  });

  test("authorizations and peerings expose list, get and create operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ExpressRouteCircuitClient({ fetch });
    await client.expressRouteCircuitAuthorizationsList(CIRCUIT_REF);
    await client.expressRouteCircuitAuthorizationsGet({ ...CIRCUIT_REF, authorizationName: "auth1" });
    await client.expressRouteCircuitAuthorizationsCreateOrUpdate({ ...CIRCUIT_REF, authorizationName: "auth1" }, {});
    await client.expressRouteCircuitAuthorizationsDelete({ ...CIRCUIT_REF, authorizationName: "auth1" });
    await client.expressRouteCircuitPeeringsList(CIRCUIT_REF);
    await client.expressRouteCircuitPeeringsGet({ ...CIRCUIT_REF, peeringName: "p1" });
    await client.expressRouteCircuitPeeringsCreateOrUpdate({ ...CIRCUIT_REF, peeringName: "p1" }, {});
    await client.expressRouteCircuitPeeringsDelete({ ...CIRCUIT_REF, peeringName: "p1" });
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "PUT",
      "DELETE",
      "GET",
      "GET",
      "PUT",
      "DELETE",
    ]);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/authorizations/auth1")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new ExpressRouteCircuitClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_REF)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new ExpressRouteCircuitClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsListAll("sub").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new ExpressRouteCircuitClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_REF)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path params and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ExpressRouteCircuitClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll("sub")).rejects.toThrow("Malformed JSON response");
    const badProtocol = new ExpressRouteCircuitClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.expressRouteCircuitsGet({ ...CIRCUIT_REF, circuitName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ExpressRouteCircuitClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll("sub", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const key of keys) {
      expect(sdkKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CIRCUIT_LIST));
    const tools = createMcpTools(new ExpressRouteCircuitClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("express_route_circuits_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT_LIST));
  });

  test("get circuit validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new ExpressRouteCircuitClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_circuits_get", CIRCUIT_REF);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });

  test("stats tool returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new ExpressRouteCircuitClient({ fetch: mockFetch(() => json(STATS)).fetch }));
    const ok = await server.callTool("express_route_circuits_get_stats", CIRCUIT_REF);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(STATS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("delete tool serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new ExpressRouteCircuitClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_delete");
    if (!tool) {
      throw new Error("express_route_circuits_delete tool missing");
    }
    const result = await tool.handler(CIRCUIT_REF);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
