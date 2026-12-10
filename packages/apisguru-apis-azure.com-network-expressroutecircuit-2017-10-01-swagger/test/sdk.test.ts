import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  PATHS,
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

const base = "https://management.azure.com";
const sub = "subid";
const rg = "test-rg";
const circuit = "circuit1";

/** Path placeholder -> value used when exercising an operation. */
const PLACEHOLDER_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: sub,
  resourceGroupName: rg,
  circuitName: circuit,
  authorizationName: "auth1",
  peeringName: "p1",
  devicePath: "device0",
};

/** MCP schema key for each path placeholder (resourceGroupName is shortened). */
const SCHEMA_KEY: Readonly<Record<string, string>> = {
  resourceGroupName: "resourceGroup",
};

/** Build a valid MCP tool input for one operation. */
function toolInput(path: string, method: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const placeholder = match[1];
    if (placeholder === undefined || placeholder === "subscriptionId") {
      continue;
    }
    input[SCHEMA_KEY[placeholder] ?? placeholder] = PLACEHOLDER_VALUES[placeholder];
  }
  if (method === "PUT" || method === "PATCH") {
    input.body = { tags: { a: "b" } };
  }
  return input;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${PATHS.circuitsAll}`,
      `GET ${PATHS.serviceProviders}`,
      `GET ${PATHS.circuits}`,
      `DELETE ${PATHS.circuit}`,
      `GET ${PATHS.circuit}`,
      `PATCH ${PATHS.circuit}`,
      `PUT ${PATHS.circuit}`,
      `GET ${PATHS.authorizations}`,
      `DELETE ${PATHS.authorization}`,
      `GET ${PATHS.authorization}`,
      `PUT ${PATHS.authorization}`,
      `GET ${PATHS.peerings}`,
      `DELETE ${PATHS.peering}`,
      `GET ${PATHS.peering}`,
      `PUT ${PATHS.peering}`,
      `POST ${PATHS.peering}/arpTables/{devicePath}`,
      `POST ${PATHS.peering}/routeTables/{devicePath}`,
      `POST ${PATHS.peering}/routeTablesSummary/{devicePath}`,
      `GET ${PATHS.peering}/stats`,
      `GET ${PATHS.circuit}/stats`,
    ]);
  });

  test("every endpoint carries a unique operationId", () => {
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription-wide collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "c1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const result = await client.listAll();
    expect(result.value).toEqual([{ name: "c1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `${base}/subscriptions/${sub}/providers/Microsoft.Network/expressRouteCircuits?api-version=2017-10-01`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServiceProviders sends the bearer token and honours a per-call subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    await client.listServiceProviders({ subscriptionId: "override" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/override/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("getCircuit encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: circuit, id: "/x" }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const result = await client.getCircuit(rg, "a b/c");
    expect(result.name).toBe(circuit);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network/expressRouteCircuits/a%20b%2Fc`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("createOrUpdateCircuit sends a JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: circuit }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const payload = { location: "brazilsouth", sku: { name: "Standard_MeteredData" } };
    const created = await client.createOrUpdateCircuit(rg, circuit, payload);
    expect(created.name).toBe(circuit);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("updateCircuitTags issues PATCH with the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const result = await client.updateCircuitTags(rg, circuit, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteCircuit accepts an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    await expect(client.deleteCircuit(rg, circuit)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("authorization and peering helpers hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/authorizations")) return json({ value: [{ name: "auth1" }] });
      if (url.pathname.endsWith("/peerings")) return json({ value: [{ name: "AzurePrivatePeering" }] });
      return json({ name: "single" });
    });
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    expect((await client.listAuthorizations(rg, circuit)).value).toEqual([{ name: "auth1" }]);
    expect((await client.listPeerings(rg, circuit)).value).toEqual([{ name: "AzurePrivatePeering" }]);
    expect((await client.getAuthorization(rg, circuit, "auth1")).name).toBe("single");
    expect((await client.getPeering(rg, circuit, "AzurePrivatePeering")).name).toBe("single");
    await client.createOrUpdateAuthorization(rg, circuit, "auth1", { properties: {} });
    await client.createOrUpdatePeering(rg, circuit, "p1", { properties: {} });
    await client.deleteAuthorization(rg, circuit, "auth1");
    await client.deletePeering(rg, circuit, "p1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "GET", "GET", "PUT", "PUT", "DELETE", "DELETE"]);
  });

  test("POST diagnostic endpoints and stats use the peering paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    await client.listArpTable(rg, circuit, "p1", "device0");
    await client.listRoutesTable(rg, circuit, "p1", "device0");
    await client.listRoutesTableSummary(rg, circuit, "p1", "device0");
    await client.getPeeringStats(rg, circuit, "p1");
    await client.getStats(rg, circuit);
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST", "POST", "GET", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network/expressRouteCircuits/${circuit}/peerings/p1/arpTables/device0`
    );
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/peerings/p1/stats")).toBe(true);
    expect(new URL(calls[4]?.url ?? "").pathname.endsWith(`/${circuit}/stats`)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: sub, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: sub, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: sub, maxRetries: 3 });
    await expect(client.listAll()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: sub, maxRetries: 0 });
    await expect(client.listAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: sub, maxRetries: 0 });
    await expect(client.listAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient({ maxRetries: 0 });
    expect(() => noSub.resolvePath(PATHS.circuit, { resourceGroupName: rg })).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: sub,
      headers: { "X-Evil": "a\r\nInjected: 1" },
    });
    await expect(client.listAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(toolKeys).size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call against a mock server", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: sub });
    const tools = createMcpTools(client);
    for (const tool of tools) {
      const result = await tool.handler(toolInput(tool.path, tool.method));
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(tools.length);
    expect(calls.every((c) => c.url.startsWith(base))).toBe(true);
    expect(calls.map((c) => c.method)).toEqual(tools.map((tool) => tool.method));
  });

  test("list_all tool reaches the Azure collection endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "c1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: sub }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({});
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"c1\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/providers/Microsoft.Network/expressRouteCircuits`
    );
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: sub }));
    const invalid = await server.callTool("express_route_circuits_get", { resourceGroup: rg });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      resourceGroup: rg,
      circuitName: circuit,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
    expect(server.name).toBe("apisguru-apis-azure.com-network-expressroutecircuit-2017-10-01-swagger");
  });
});
