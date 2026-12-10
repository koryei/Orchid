import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitPeering,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  name: "circuitName",
  type: "Microsoft.Network/expressRouteCircuits",
  location: "westus",
  properties: { provisioningState: "Succeeded", serviceKey: "a1410692" },
};

const PEERING: ExpressRouteCircuitPeering = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: { peeringType: "AzurePrivatePeering", vlanId: 200, state: "Enabled" },
};

const CIRCUIT_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT_PARAMS = {
  subscriptionId: "sub1",
  resourceGroupName: "rg1",
  circuitName: "circuitName",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(keys).toContain(`GET ${CIRCUIT_PREFIX}`);
    expect(keys).toContain(`DELETE ${CIRCUIT_PREFIX}/{circuitName}`);
    expect(keys).toContain(`PATCH ${CIRCUIT_PREFIX}/{circuitName}`);
    expect(keys).toContain(`PUT ${CIRCUIT_PREFIX}/{circuitName}`);
    expect(keys).toContain(
      `POST ${CIRCUIT_PREFIX}/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`
    );
    expect(keys).toContain(
      `POST ${CIRCUIT_PREFIX}/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`
    );
    expect(keys).toContain(`GET ${CIRCUIT_PREFIX}/{circuitName}/stats`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("expressRouteCircuitsListAll hits the subscription path with api-version", async () => {
    const payload = { value: [CIRCUIT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsListAll({ subscriptionId: "sub1" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub1/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = createClient({ fetch });
    await client.expressRouteCircuitsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      circuitName: "circuit/name",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/expressRouteCircuits/circuit%2Fname"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("expressRouteCircuitsUpdateTags issues PATCH with the tags body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CIRCUIT, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCircuitsUpdateTags(CIRCUIT_PARAMS, {
      tags: { tag1: "value1" },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("expressRouteCircuitsCreateOrUpdate issues PUT and returns the circuit", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsCreateOrUpdate(CIRCUIT_PARAMS, CIRCUIT);
    expect(result.properties?.serviceKey).toBe("a1410692");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName"
    );
  });

  test("expressRouteCircuitsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsDelete(CIRCUIT_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("expressRouteCircuitPeeringsCreateOrUpdate targets the peering path", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitPeeringsCreateOrUpdate(
      { ...CIRCUIT_PARAMS, peeringName: "AzurePrivatePeering" },
      PEERING
    );
    expect(result.properties?.vlanId).toBe(200);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering"
    );
  });

  test("expressRouteCircuitsListArpTable issues POST on the arpTables device path", async () => {
    const payload = {
      value: [{ age: 0, interface: "Microsoft", ipAddress: "1.2.3.4", macAddress: "aa" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsListArpTable({
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
      devicePath: "device0",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering/arpTables/device0"
    );
  });

  test("expressRouteCircuitsGetStats returns peering statistics", async () => {
    const stats = { primarybytesIn: 537408, primarybytesOut: 44032550 };
    const { fetch } = mockFetch(() => json(stats));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitsGetStats(CIRCUIT_PARAMS)).resolves.toEqual(stats);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsGet(CIRCUIT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "sub1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits")
    ).toThrow("Unsupported protocol");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, circuitName: "" })
    ).rejects.toThrow("Missing required path parameter");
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
      client.expressRouteCircuitsListAll({ subscriptionId: "sub1", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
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
    const result = await tool.handler(CIRCUIT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_circuits_get", CIRCUIT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data and errors for unknown tools", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [PEERING] })).fetch })
    );
    const ok = await server.callTool("express_route_circuit_peerings_list", CIRCUIT_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ value: [PEERING] }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });

  test("create_or_update handlers send the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "express_route_circuit_peerings_create_or_update"
    );
    if (!tool) {
      throw new Error("peering create_or_update tool missing");
    }
    const result = await tool.handler({
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
      body: { name: "AzurePrivatePeering", properties: { vlanId: 200 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "AzurePrivatePeering",
      properties: { vlanId: 200 },
    });
  });

  test("delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_delete");
    if (!tool) {
      throw new Error("express_route_circuits_delete tool missing");
    }
    const result = await tool.handler(CIRCUIT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
