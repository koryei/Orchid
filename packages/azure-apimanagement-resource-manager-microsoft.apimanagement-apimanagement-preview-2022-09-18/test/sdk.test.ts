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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SERVICE = "apim-orchid";
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const BASE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/loggers`;
const CLIENT_OPTS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`HEAD ${TEMPLATE_PATH}/{loggerId}`);
    expect(keys).toContain(`PATCH ${TEMPLATE_PATH}/{loggerId}`);
    expect(keys).toContain(`GET ${TEMPLATE_PATH}`);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("listLoggersByService sends api-version and query parameters", async () => {
    const payload = { value: [{ name: "logger1", properties: { loggerType: "azureEventHub" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...CLIENT_OPTS });
    await expect(client.listLoggersByService({ filter: "name eq 'logger1'", top: 5, skip: 2 })).resolves.toEqual(
      payload
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'logger1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLoggerEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-1" } }));
    const client = createClient({ fetch, ...CLIENT_OPTS });
    await expect(client.getLoggerEntityTag({ loggerId: "logger1" })).resolves.toBe("etag-1");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/logger1`);
  });

  test("getLogger includes If-Match when provided", async () => {
    const payload = { name: "logger1", properties: { loggerType: "applicationInsights" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...CLIENT_OPTS });
    await expect(client.getLogger({ loggerId: "logger1", ifMatch: "*" })).resolves.toEqual(payload);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/logger1`);
  });

  test("createOrUpdateLogger PUTs the JSON body with credentials", async () => {
    const body = {
      properties: {
        loggerType: "azureEventHub",
        description: "eh logger",
        credentials: { name: "eh", connectionString: "Endpoint=sb://example" },
        isBuffered: true,
      },
    };
    const { fetch, calls } = mockFetch(() => json({ name: "logger1", ...body }, 201));
    const client = new OrchidClient({ fetch, ...CLIENT_OPTS });
    const result = await client.createOrUpdateLogger({ loggerId: "logger1", body });
    expect(result.name).toBe("logger1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateLogger PATCHes and deleteLogger accepts 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "logger1", properties: { isBuffered: false } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, ...CLIENT_OPTS });
    await expect(
      client.updateLogger({ loggerId: "logger1", body: { properties: { isBuffered: false } }, ifMatch: "etag-1" })
    ).resolves.toEqual({ name: "logger1", properties: { isBuffered: false } });
    await expect(client.deleteLogger({ loggerId: "logger1", ifMatch: "etag-1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, ...CLIENT_OPTS });
    await expect(client.listLoggersByService()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, ...CLIENT_OPTS });
    const error = await client.getLogger({ loggerId: "logger1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx, rejects malformed JSON and unsafe input", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, ...CLIENT_OPTS });
    await expect(client.listLoggersByService()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, ...CLIENT_OPTS });
    await expect(broken.getLogger({ loggerId: "logger1" })).rejects.toThrow("Malformed JSON response");

    expect(() => new OrchidClient({ baseUrl: "ftp://example.test", ...CLIENT_OPTS }).buildUrl(BASE_PATH)).toThrow(
      "Unsupported protocol"
    );
    const missing = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => missing.listLoggersByService()).toThrow("subscriptionId");
    expect(() => client.getLogger({ loggerId: "../escape" })).toThrow("Unsafe path parameter");
    expect(() => client.getLogger({ loggerId: "logger1\r\nX-Injected: 1" })).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logger_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "logger1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...CLIENT_OPTS }));
    const tool = tools.find((entry) => entry.name === "logger_get");
    if (!tool) {
      throw new Error("logger_get tool missing");
    }
    const result = await tool.handler({ loggerId: "logger1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "logger1" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/logger1`);
  });

  test("logger_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "PreconditionFailed" } }, 412));
    const server = createMcpServer(new OrchidClient({ fetch, ...CLIENT_OPTS }));
    const invalid = await server.callTool("logger_update", { loggerId: "logger1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("logger_update", {
      loggerId: "logger1",
      ifMatch: "etag-1",
      body: { properties: { description: "updated" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
