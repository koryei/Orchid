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

const SUB = "subid";
const RG = "rg1";
const CIRCUIT = "circuitName";

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(26);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("includes every HTTP verb used by the spec", () => {
    const verbs = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...verbs].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
  });
});

describe("OrchidClient", () => {
  test("listAllCircuits expands the subscription path and sets api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: CIRCUIT }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllCircuits({ subscriptionId: SUB });
    expect(result.value).toEqual([{ name: CIRCUIT }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCircuits`);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token from a token provider on every call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      token: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.listServiceProviders({ subscriptionId: SUB });
    await client.listServiceProviders({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("getCircuit encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CIRCUIT }));
    const client = createClient({ fetch });
    await client.getCircuit({ subscriptionId: SUB, resourceGroupName: "rg 1", circuitName: CIRCUIT });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}`
    );
  });

  test("createOrUpdateCircuit PUTs a JSON body", async () => {
    const payload = { location: "westus", sku: { name: "Standard_MeteredData" } };
    const { fetch, calls } = mockFetch(() => json({ ...payload, id: "abc" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateCircuit(
      { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT },
      payload
    );
    expect(created.id).toBe("abc");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("updateCircuitTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateCircuitTags(
      { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteCircuit accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteCircuit({ subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listArpTable POSTs to the device path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ interface: "Microsoft" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listArpTable({
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      peeringName: "AzurePrivatePeering",
      devicePath: "devicePath",
    });
    expect(result.value).toEqual([{ interface: "Microsoft" }]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}/peerings/AzurePrivatePeering/arpTables/devicePath`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCircuitStats({ subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPeerings({ subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT }).catch(
      (err: unknown) => err
    );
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
    await expect(client.listAuthorizations({ subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllCircuits({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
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
      client.listAllCircuits({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", { subscriptionId: SUB })).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", {})).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listAllCircuits({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(26);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool name matches its operationId in snake_case", () => {
    for (const tool of MCP_TOOLS) {
      const expected = tool.operationId
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .toLowerCase()
        .replace(/^_+|_+$/g, "");
      expect(tool.name).toBe(expected);
    }
  });

  test("a read tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: CIRCUIT }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("express_route_circuits_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: CIRCUIT }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCircuits`
    );
  });

  test("a write tool handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "created" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_circuit_connections_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      peeringName: "AzurePrivatePeering",
      connectionName: "conn",
      body: { properties: { addressPrefix: "10.0.0.0/29" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { addressPrefix: "10.0.0.0/29" } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
