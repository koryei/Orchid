import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitListResult,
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

const SUB = "sub-1";
const RG = "rg-1";
const CIRCUIT_NAME = "circuit-1";
const CIRCUIT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const CIRCUIT_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/expressRouteCircuits/circuit-1";

const CIRCUIT: ExpressRouteCircuit = {
  id: CIRCUIT_PATH,
  location: "westus",
  name: CIRCUIT_NAME,
  tags: { env: "test" },
  etag: "W/\"etag-1\"",
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  properties: {
    circuitProvisioningState: "Enabled",
    serviceProviderProvisioningState: "Provisioned",
    serviceKey: "service-key",
    serviceProviderProperties: {
      serviceProviderName: "Microsoft Azure",
      peeringLocation: "Silicon Valley",
      bandwidthInMbps: 200,
    },
  },
};

const CIRCUIT_LIST: ExpressRouteCircuitListResult = {
  nextLink:
    "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/expressRouteCircuits?$skip=1",
  value: [CIRCUIT],
};

const CIRCUIT_SCOPE = { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT_NAME };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(keys).toContain(`PUT ${CIRCUIT_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${CIRCUIT_TEMPLATE}`);
    expect(keys).toContain(`GET ${CIRCUIT_TEMPLATE}/arpTable`);
    expect(keys).toContain(`GET ${CIRCUIT_TEMPLATE}/routesTable`);
    expect(keys).toContain(`GET ${CIRCUIT_TEMPLATE}/stats`);
    expect(keys).toContain(`GET ${CIRCUIT_TEMPLATE}/authorizations`);
    expect(keys).toContain(`PUT ${CIRCUIT_TEMPLATE}/authorizations/{authorizationName}`);
    expect(keys).toContain(`GET ${CIRCUIT_TEMPLATE}/peerings/{peeringName}`);
  });

  test("operationIds match the OpenAPI document", () => {
    const byId = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint.method]));
    expect(byId.get("ExpressRouteCircuits_ListAll")).toBe("GET");
    expect(byId.get("ExpressRouteServiceProviders_List")).toBe("GET");
    expect(byId.get("ExpressRouteCircuits_List")).toBe("GET");
    expect(byId.get("ExpressRouteCircuits_Delete")).toBe("DELETE");
    expect(byId.get("ExpressRouteCircuits_Get")).toBe("GET");
    expect(byId.get("ExpressRouteCircuits_CreateOrUpdate")).toBe("PUT");
    expect(byId.get("ExpressRouteCircuits_ListArpTable")).toBe("GET");
    expect(byId.get("ExpressRouteCircuitAuthorizations_List")).toBe("GET");
    expect(byId.get("ExpressRouteCircuitAuthorizations_Delete")).toBe("DELETE");
    expect(byId.get("ExpressRouteCircuitAuthorizations_Get")).toBe("GET");
    expect(byId.get("ExpressRouteCircuitAuthorizations_CreateOrUpdate")).toBe("PUT");
    expect(byId.get("ExpressRouteCircuitPeerings_List")).toBe("GET");
    expect(byId.get("ExpressRouteCircuitPeerings_Delete")).toBe("DELETE");
    expect(byId.get("ExpressRouteCircuitPeerings_Get")).toBe("GET");
    expect(byId.get("ExpressRouteCircuitPeerings_CreateOrUpdate")).toBe("PUT");
    expect(byId.get("ExpressRouteCircuits_ListRoutesTable")).toBe("GET");
    expect(byId.get("ExpressRouteCircuits_ListStats")).toBe("GET");
  });
});

describe("OrchidClient", () => {
  test("expressRouteCircuitsListAll targets the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsListAll({ subscriptionId: SUB });
    expect(result).toEqual(CIRCUIT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/expressRouteCircuits");
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expressRouteServiceProvidersList hits the providers path", async () => {
    const payload = { value: [{ id: "provider-1", properties: { peeringLocations: ["Silicon Valley"] } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.expressRouteServiceProvidersList({
      subscriptionId: SUB,
      apiVersion: "2016-09-01",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("circuit CRUD operations encode path segments and send the JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitsList({ subscriptionId: SUB, resourceGroupName: RG });
    await client.expressRouteCircuitsGet(CIRCUIT_SCOPE);
    await client.expressRouteCircuitsCreateOrUpdate({ ...CIRCUIT_SCOPE, body: CIRCUIT });
    await client.expressRouteCircuitsDelete(CIRCUIT_SCOPE);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/expressRouteCircuits"
    );
    for (const call of calls.slice(1)) {
      expect(new URL(call.url).pathname).toBe(CIRCUIT_PATH);
    }
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.body).toBe(JSON.stringify(CIRCUIT));
    expect(calls[1]?.body).toBeNull();
  });

  test("authorizations, peerings, arp, routes table and stats use their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitAuthorizationsList(CIRCUIT_SCOPE);
    await client.expressRouteCircuitAuthorizationsGet({ ...CIRCUIT_SCOPE, authorizationName: "auth-1" });
    await client.expressRouteCircuitAuthorizationsCreateOrUpdate({
      ...CIRCUIT_SCOPE,
      authorizationName: "auth-1",
      body: { id: "auth-1", properties: { authorizationKey: "key", authorizationUseStatus: "Available" } },
    });
    await client.expressRouteCircuitAuthorizationsDelete({ ...CIRCUIT_SCOPE, authorizationName: "auth-1" });
    await client.expressRouteCircuitPeeringsList(CIRCUIT_SCOPE);
    await client.expressRouteCircuitPeeringsGet({ ...CIRCUIT_SCOPE, peeringName: "AzurePrivatePeering" });
    await client.expressRouteCircuitPeeringsCreateOrUpdate({
      ...CIRCUIT_SCOPE,
      peeringName: "AzurePrivatePeering",
      body: { properties: { peeringType: "AzurePrivatePeering", vlanId: 200 } },
    });
    await client.expressRouteCircuitPeeringsDelete({ ...CIRCUIT_SCOPE, peeringName: "AzurePrivatePeering" });
    await client.expressRouteCircuitsListArpTable(CIRCUIT_SCOPE);
    await client.expressRouteCircuitsListRoutesTable(CIRCUIT_SCOPE);
    await client.expressRouteCircuitsListStats(CIRCUIT_SCOPE);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${CIRCUIT_PATH}/authorizations`,
      `GET ${CIRCUIT_PATH}/authorizations/auth-1`,
      `PUT ${CIRCUIT_PATH}/authorizations/auth-1`,
      `DELETE ${CIRCUIT_PATH}/authorizations/auth-1`,
      `GET ${CIRCUIT_PATH}/peerings`,
      `GET ${CIRCUIT_PATH}/peerings/AzurePrivatePeering`,
      `PUT ${CIRCUIT_PATH}/peerings/AzurePrivatePeering`,
      `DELETE ${CIRCUIT_PATH}/peerings/AzurePrivatePeering`,
      `GET ${CIRCUIT_PATH}/arpTable`,
      `GET ${CIRCUIT_PATH}/routesTable`,
      `GET ${CIRCUIT_PATH}/stats`,
    ]);
  });

  test("sends the bearer token and encodes path values", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.expressRouteCircuitsList({ subscriptionId: "sub 1", resourceGroupName: "rg/1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2F1/providers/Microsoft.Network/expressRouteCircuits"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: SUB })).resolves.toEqual(CIRCUIT_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteCircuitsListAll({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "circuit not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.expressRouteCircuitsGet(CIRCUIT_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "circuit not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/expressRouteCircuits")).toThrow("Unsupported protocol");
    expect(() =>
      client.expressRouteCircuitsGet({ subscriptionId: SUB, resourceGroupName: "", circuitName: CIRCUIT_NAME })
    ).toThrow("Missing required path parameter");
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
      client.expressRouteCircuitsListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("circuit get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const result = await tool.handler(CIRCUIT_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CIRCUIT_PATH);
  });

  test("circuit create handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_circuits_create_or_update", {
      ...CIRCUIT_SCOPE,
      body: { location: "westus", sku: { name: "Standard_MeteredData", tier: "Standard" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard_MeteredData", tier: "Standard" },
    });
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_circuits_get", CIRCUIT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(CIRCUIT_LIST)).fetch })
    );
    const ok = await server.callTool("express_route_circuits_list_all", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CIRCUIT_LIST));
    expect(server.listTools()).toHaveLength(17);
    expect(server.listTools().map((tool) => tool.name)).toContain("express_route_circuits_list_stats");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
