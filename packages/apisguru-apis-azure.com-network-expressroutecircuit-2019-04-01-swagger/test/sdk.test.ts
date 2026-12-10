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

const CIRCUIT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const CIRCUIT =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/c1";

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(keys).toContain(
      `POST ${CIRCUIT_PATH}/peerings/{peeringName}/arpTables/{devicePath}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "c1" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1" });
    const result = await client.expressRouteCircuitsListAll();
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub1/providers/Microsoft.Network/expressRouteCircuits");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get expands every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c1", id: "id1" }));
    const client = createClient({ fetch });
    const circuit = await client.expressRouteCircuitsGet({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      circuitName: "c1",
    });
    expect(circuit.name).toBe("c1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CIRCUIT);
  });

  test("updateTags sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c1", tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1" });
    const updated = await client.expressRouteCircuitsUpdateTags({
      resourceGroupName: "rg1",
      circuitName: "c1",
      tags: { env: "prod" },
    });
    expect(updated.tags).toEqual({ env: "prod" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("createOrUpdate forwards the request body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1" });
    await client.expressRouteCircuitsCreateOrUpdate(
      { resourceGroupName: "rg1", circuitName: "c1" },
      { location: "westus", sku: { name: "Standard_MeteredData" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard_MeteredData" },
    });
  });

  test("delete resolves with no value on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1" });
    await expect(
      client.expressRouteCircuitsDelete({ resourceGroupName: "rg1", circuitName: "c1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("post diagnostics encode the device path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ age: 0, interface: "Microsoft" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1" });
    const table = await client.expressRouteCircuitsListArpTable({
      resourceGroupName: "rg1",
      circuitName: "c1",
      peeringName: "AzurePrivatePeering",
      devicePath: "device path/1",
    });
    expect(table).toEqual({ value: [{ age: 0, interface: "Microsoft" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${CIRCUIT}/peerings/AzurePrivatePeering/arpTables/device%20path%2F1`);
  });

  test("missing path parameter throws a descriptive error", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.expressRouteCircuitsGet({ resourceGroupName: "rg1", circuitName: "c1" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsListAll()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsListAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1", maxRetries: 3 });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1", maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub1", maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "sub1", headers: { "X-Test": "a\r\nb" } });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain(`GET ${CIRCUIT_PATH}/stats`);
    expect(keys).toContain(
      `POST ${CIRCUIT_PATH}/peerings/{peeringName}/routeTablesSummary/{devicePath}`
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "c1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub1" }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("express_route_circuits_list_all tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"c1\"}]}");
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub1" }));
    const invalid = await server.callTool("express_route_circuits_get", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      resourceGroupName: "rg1",
      circuitName: "c1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete tool reports a successful empty response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub1" }));
    const result = await server.callTool("express_route_circuits_delete", {
      resourceGroupName: "rg1",
      circuitName: "c1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
