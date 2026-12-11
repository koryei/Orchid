import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const servers: { stop: () => void }[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.stop();
  }
});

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

function startMockServer(): { url: string; hits: URL[] } {
  const hits: URL[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      hits.push(url);
      return Response.json({ method: request.method, path: url.pathname, query: url.search });
    },
  });
  servers.push({ stop: () => server.stop(true) });
  return { url: `http://127.0.0.1:${server.port}`, hits };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "Api_ListByService")).toBe(true);
    expect(
      SDK_ENDPOINTS.some(
        (endpoint) => endpoint.method === "GET" && endpoint.path.endsWith("/apis/{apiId}?export=true")
      )
    ).toBe(true);
  });
});

describe("path helpers", () => {
  test("extracts and fills path templates safely", () => {
    const path = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/x";
    expect(pathParamNames(path)).toEqual(["subscriptionId", "resourceGroupName"]);
    expect(fillPath(path, { subscriptionId: "sub 1", resourceGroupName: "rg" })).toBe(
      "/subscriptions/sub%201/resourceGroups/rg/providers/x"
    );
    expect(() => fillPath(path, { subscriptionId: "sub" })).toThrow("Missing path parameter");
    expect(() => fillPath(path, { subscriptionId: "sub", resourceGroupName: "../etc" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("OrchidClient", () => {
  test("builds a URL from the table row and sends api-version plus bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], count: 0 }));
    const client = new OrchidClient({ fetch, token: "unit-test-token" });
    const result = await client.call<{ count: number }>("Api_ListByService", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc" },
      query: { top: 5 },
    });
    expect(result.count).toBe(0);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer unit-test-token");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/apis"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(url.searchParams.get("top")).toBe("5");
  });

  test("sends a JSON body for PUT operations and keeps embedded path query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "created" }, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.call("ApiRelease_CreateOrUpdate", {
      pathParams: {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "svc",
        apiId: "api",
        releaseId: "rel",
      },
      body: { properties: { notes: "release" } },
    });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { notes: "release" } });

    await client.call("ApiExport_Get", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc", apiId: "api" },
      query: { format: "swagger-link", export: "true" },
    });
    const exportUrl = new URL(calls[1]?.url ?? "");
    expect(exportUrl.pathname.endsWith("/apis/api")).toBe(true);
    expect(exportUrl.searchParams.get("export")).toBe("true");
    expect(exportUrl.searchParams.get("format")).toBe("swagger-link");
  });

  test("retries 429 honouring Retry-After and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("Api_Get", { pathParams: { subscriptionId: "s", resourceGroupName: "r", serviceName: "x", apiId: "a" } })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: "down" }, 503));
    const broken = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await broken
      .call("Api_Get", {
        pathParams: { subscriptionId: "s", resourceGroupName: "r", serviceName: "x", apiId: "a" },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("rejects unknown operation ids, CRLF headers, and cross-origin base URLs", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Nope_Missing")).rejects.toThrow("Unknown operationId");
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}", {
        pathParams: { subscriptionId: "sub" },
        headers: { "X-Test": "a\r\nInjected: 1" },
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/apis")).toThrow(
      "Unsupported protocol"
    );
  });

  test("performs a real HTTP round trip against a local Bun.serve mock server", async () => {
    const server = startMockServer();
    const client = new OrchidClient({ baseUrl: server.url, maxRetries: 0, token: "live" });
    const result = await client.call<{ method: string; path: string; query: string }>("Api_Get", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc", apiId: "a1" },
      query: { "if-match-extra": "yes" },
    });
    expect(result.method).toBe("GET");
    expect(result.path).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/apis/a1"
    );
    expect(result.query).toContain("api-version=2023-05-01-preview");
    expect(server.hits).toHaveLength(1);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_TABLE.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(ENDPOINT_TABLE.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(toolName("Api_ListByService")).toBe("api_list_by_service");
  });

  test("tool schema requires every path parameter of its row", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Api_Delete");
    const missing = tool?.inputSchema.safeParse({ pathParams: { subscriptionId: "s" } });
    expect(missing?.success).toBe(false);
    const valid = tool?.inputSchema.safeParse({
      pathParams: { subscriptionId: "s", resourceGroupName: "r", serviceName: "x", apiId: "a" },
    });
    expect(valid?.success).toBe(true);
  });

  test("handler executes the SDK call and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "svc" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Api_ListByService");
    if (!tool) {
      throw new Error("Api_ListByService tool missing");
    }
    const result = await tool.handler({
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "svc" }));
    expect(calls).toHaveLength(1);

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({}, 401)).fetch }));
    const failure = await failing.callTool(tool.name, {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("server lists tools and rejects unknown names or invalid input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(ENDPOINT_TABLE.length);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const invalid = await server.callTool("api_list_by_service", { pathParams: {} });
    expect(invalid.isError).toBe(true);
  });

  test("tool handler round-trips through a local mock HTTP server", async () => {
    const httpServer = startMockServer();
    const tools = createMcpTools(new OrchidClient({ baseUrl: httpServer.url, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.operationId === "ApiOperation_ListByApi");
    if (!tool) {
      throw new Error("ApiOperation_ListByApi tool missing");
    }
    const result = await tool.handler({
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc", apiId: "a1" },
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { method: string; path: string };
    expect(payload.method).toBe("GET");
    expect(payload.path.endsWith("/apis/a1/operations")).toBe(true);
    expect(httpServer.hits).toHaveLength(1);
  });
});
