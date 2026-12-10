import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUB = "sub-123";
const RG = "rg-net";
const CIRCUIT = "circuit-a";
const BASE = "https://management.azure.com";

describe("SDK endpoint manifest", () => {
  test("exposes all 19 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`
    );
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`
    );
  });
});

describe("OrchidClient", () => {
  test("listAllExpressRouteCircuits hits the subscription scope with api-version", async () => {
    const payload = { value: [{ name: "circuit-a", location: "westeurope" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listAllExpressRouteCircuits();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCircuits`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExpressRouteCircuits expands the resource group into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listExpressRouteCircuits(RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits`
    );
  });

  test("getExpressRouteCircuit sends the bearer token and encodes path segments", async () => {
    const circuit = { name: CIRCUIT, properties: { allowClassicOperations: true } };
    const { fetch, calls } = mockFetch(() => json(circuit));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const result = await client.getExpressRouteCircuit(RG, "circuit/with space");
    expect(result).toEqual(circuit);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/circuit%2Fwith%20space`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateExpressRouteCircuit PUTs a JSON body", async () => {
    const body = { location: "westeurope", sku: { name: "Standard", tier: "Standard" as const } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: CIRCUIT }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateExpressRouteCircuit(RG, CIRCUIT, body);
    expect(result.name).toBe(CIRCUIT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteExpressRouteCircuit resolves with undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteExpressRouteCircuit(RG, CIRCUIT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listArpTable posts to the device path endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ ipAddress: "10.0.0.1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listArpTable(RG, CIRCUIT, "AzurePrivatePeering", "primary");
    expect(result.value?.[0]?.ipAddress).toBe("10.0.0.1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}/peerings/AzurePrivatePeering/arpTables/primary`
    );
  });

  test("getStats and getPeeringStats return stat objects", async () => {
    const stats = { primarybytesIn: 1, primarybytesOut: 2, secondarybytesIn: 3, secondarybytesOut: 4 };
    const { fetch, calls } = mockFetch(() => json(stats));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.getStats(RG, CIRCUIT)).resolves.toEqual(stats);
    await expect(client.getPeeringStats(RG, CIRCUIT, "AzurePublicPeering")).resolves.toEqual(stats);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/peerings/AzurePublicPeering/stats")).toBe(true);
  });

  test("retries 429 with Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAuthorizations(RG, CIRCUIT)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPeerings(RG, CIRCUIT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.getAuthorization(RG, CIRCUIT, "auth-1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listRoutesTable(RG, CIRCUIT, "p", "d")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.getExpressRouteCircuit(RG, CIRCUIT, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits", {
        subscriptionId: SUB,
      })
    ).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.listExpressRouteCircuits("rg")).toThrow("Missing path parameter");
  });

  test("allows a per-call subscription and api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listExpressRouteCircuits(RG, { subscriptionId: "other-sub", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.startsWith("/subscriptions/other-sub/")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_circuits_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: CIRCUIT }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, circuitName: CIRCUIT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: CIRCUIT }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("express_route_circuits_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.listTools()[0]?.name).toBe("express_route_circuits_list_all");
  });
});
