import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "subid";
const RG = "rg1";
const CIRCUIT = "circuitName";
const CIRCUIT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const CIRCUIT_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}`;

describe("SDK endpoint manifest", () => {
  test("exposes all 24 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain(`GET ${CIRCUIT_TEMPLATE}`);
    expect(keys).toContain(`PUT ${CIRCUIT_TEMPLATE}/peerings/{peeringName}`);
    expect(keys).toContain(`POST ${CIRCUIT_TEMPLATE}/peerings/{peeringName}/arpTables/{devicePath}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("circuits.get builds the Azure URL with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "circuit", name: CIRCUIT }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const circuit = await client.circuits.get(SUB, RG, CIRCUIT);
    expect(circuit.name).toBe(CIRCUIT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CIRCUIT_BASE);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("circuits.createOrUpdate sends a JSON body and resolves async token provider", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CIRCUIT }, 201));
    const client = createClient({ fetch, token: async () => "async-token" });
    const result = await client.circuits.createOrUpdate(SUB, RG, CIRCUIT, {
      location: "westus",
      sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
    });
    expect(result.name).toBe(CIRCUIT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
    });
  });

  test("authorizations and peerings hit their nested collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.authorizations.list(SUB, RG, CIRCUIT);
    await client.authorizations.get(SUB, RG, CIRCUIT, "auth1");
    await client.peerings.list(SUB, RG, CIRCUIT);
    await client.peerings.getStats(SUB, RG, CIRCUIT, "AzurePrivatePeering");
    await client.connections.list(SUB, RG, CIRCUIT, "AzurePrivatePeering");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `${CIRCUIT_BASE}/authorizations`,
      `${CIRCUIT_BASE}/authorizations/auth1`,
      `${CIRCUIT_BASE}/peerings`,
      `${CIRCUIT_BASE}/peerings/AzurePrivatePeering/stats`,
      `${CIRCUIT_BASE}/peerings/AzurePrivatePeering/connections`,
    ]);
  });

  test("POST diagnostic endpoints target arp/route table paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.circuits.listArpTable(SUB, RG, CIRCUIT, "p1", "device0");
    await client.circuits.listRoutesTable(SUB, RG, CIRCUIT, "p1", "device0");
    await client.circuits.listRoutesTableSummary(SUB, RG, CIRCUIT, "p1", "device0");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${CIRCUIT_BASE}/peerings/p1/arpTables/device0`,
      `POST ${CIRCUIT_BASE}/peerings/p1/routeTables/device0`,
      `POST ${CIRCUIT_BASE}/peerings/p1/routeTablesSummary/device0`,
    ]);
  });

  test("circuits.delete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.circuits.delete(SUB, RG, CIRCUIT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.circuits.listAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.circuits.get(SUB, RG, CIRCUIT).catch((err: unknown) => err);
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
    await expect(client.circuits.listAll(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.circuits.listAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.circuits.listAll(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.circuits.get(SUB, RG, "..")).toThrow("Unsafe path parameter");
    expect(() => client.circuits.get(SUB, "rg/other", CIRCUIT)).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.circuits.listAll(SUB)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(24);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys)).toEqual(new Set(sdkKeys));
  });

  test("circuit get handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CIRCUIT, location: "westus" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: CIRCUIT, location: "westus" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CIRCUIT_BASE);
  });

  test("peerings create handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AzurePrivatePeering" }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((tool) => tool.name === "express_route_circuit_peerings_create_or_update");
    if (!entry) {
      throw new Error("peering create tool missing");
    }
    const ok = await entry.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      peeringName: "AzurePrivatePeering",
      body: { properties: { vlanId: 200, peeringType: "AzurePrivatePeering" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { vlanId: 200, peeringType: "AzurePrivatePeering" },
    });
    const invalid = await entry.handler({ subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
  });

  test("invalid enum values are rejected by the Zod schema", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const entry = tools.find((tool) => tool.name === "express_route_circuits_create_or_update");
    if (!entry) {
      throw new Error("circuit create tool missing");
    }
    const result = await entry.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      body: { sku: { tier: "Deluxe" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("sku.tier")).toBe(true);
  });

  test("HTTP failures are reported as tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("express_route_circuits_get_stats", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(24);
    expect(server.name).toContain("expressroutecircuit");
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
