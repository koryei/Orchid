import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : null;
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

const SUB = "subid";
const RG = "rg1";
const CIRCUIT = "circuitName";
const TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const BASE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits");
    expect(keys).toContain(`POST ${TEMPLATE}/peerings/{peeringName}/routeTablesSummary/{devicePath}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRouteCircuits expands path params and sends api-version", async () => {
    const payload = { value: [{ name: CIRCUIT, location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, bearerToken: "token-abc" });
    const result = await client.listExpressRouteCircuits(SUB, RG);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("getExpressRouteCircuit encodes path segments and hits the circuit URL", async () => {
    const circuit = { name: CIRCUIT, properties: { serviceKey: "key" } };
    const { fetch, calls } = mockFetch(() => json(circuit));
    const client = createClient({ fetch, baseUrl: "https://example.test/", apiVersion: "2018-04-01" });
    const result = await client.getExpressRouteCircuit(SUB, "rg 1", CIRCUIT);
    expect(result).toEqual(circuit);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("createOrUpdateExpressRouteCircuit sends a JSON PUT body", async () => {
    const body = { location: "brazilsouth", tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: CIRCUIT }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateExpressRouteCircuit(SUB, RG, CIRCUIT, body);
    expect(result.name).toBe(CIRCUIT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateExpressRouteCircuitTags issues a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CIRCUIT, tags: { tag2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateExpressRouteCircuitTags(SUB, RG, CIRCUIT, { tags: { tag2: "value2" } });
    expect(result.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag2: "value2" } }));
  });

  test("listExpressRouteCircuitArpTable posts to the arpTables device path", async () => {
    const payload = {
      value: [{ age: 0, interface: "Microsoft", ipAddress: "IPAddress", macAddress: "macAddress" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listExpressRouteCircuitArpTable(SUB, RG, CIRCUIT, "peeringName", "devicePath");
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/peerings/peeringName/arpTables/devicePath`);
  });

  test("deleteExpressRouteCircuit resolves to undefined on 202 Accepted", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteExpressRouteCircuit(SUB, RG, CIRCUIT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ primarybytesIn: 1, primarybytesOut: 2 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getExpressRouteCircuitStats(SUB, RG, CIRCUIT)).resolves.toEqual({
      primarybytesIn: 1,
      primarybytesOut: 2,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExpressRouteServiceProviders(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAllExpressRouteCircuits(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listExpressRouteCircuitPeerings(SUB, RG, CIRCUIT)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getExpressRouteCircuit(SUB, RG, CIRCUIT, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const remote = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => remote.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const local = new OrchidClient();
    expect(() => local.getExpressRouteCircuit("", RG, CIRCUIT)).toThrow("Missing path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are snake_case projections of operationIds", () => {
    expect(toolNameFor("ExpressRouteCircuits_ListAll")).toBe("express_route_circuits_list_all");
    expect(MCP_TOOLS.map((tool) => tool.name)).toContain("express_route_circuits_get_stats");
  });

  test("get stats handler executes the SDK call", async () => {
    const stats = { primarybytesIn: 537408, primarybytesOut: 44032550 };
    const { fetch, calls } = mockFetch(() => json(stats));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "ExpressRouteCircuits_GetStats");
    if (!tool) {
      throw new Error("ExpressRouteCircuits_GetStats tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(stats);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/stats`);
  });

  test("delete handler reports the deleted resource", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "ExpressRouteCircuitPeerings_Delete");
    if (!tool) {
      throw new Error("ExpressRouteCircuitPeerings_Delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      peeringName: "AzurePrivatePeering",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      peeringName: "AzurePrivatePeering",
    });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and catalogue length matches", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
