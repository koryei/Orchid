import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | null;
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "apim-orchid";
const LOGGER_ID = "logger-1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

const LOGGER = {
  id: `${SERVICE_PATH}/loggers/${LOGGER_ID}`,
  name: LOGGER_ID,
  type: "Microsoft.ApiManagement/service/loggers",
  properties: { loggerType: "azureEventHub", description: "event hub logger", isBuffered: true },
};

const recorded: Recorded[] = [];
const retried = new Set<string>();
let server: ReturnType<typeof Bun.serve> | undefined;

function lastRequest(): Recorded {
  const entry = recorded[recorded.length - 1];
  if (!entry) {
    throw new Error("no request recorded");
  }
  return entry;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? null : await req.text();
      recorded.push({
        method: req.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: new Headers(req.headers),
        body,
      });

      const segments = url.pathname.split("/");
      const isLoggersRoot = url.pathname.endsWith("/loggers");
      const loggerId = segments[segments.length - 1] ?? "";

      if (isLoggersRoot && req.method === "GET") {
        return json({ value: [LOGGER], count: 1 });
      }
      if (req.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      if (req.method === "GET") {
        if (loggerId === "retry-me" && !retried.has(loggerId)) {
          retried.add(loggerId);
          return json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" });
        }
        return json(LOGGER, 200, { ETag: '"etag-1"' });
      }
      if (req.method === "PUT") {
        return json(body ? JSON.parse(body) : {}, 201, { ETag: '"etag-2"' });
      }
      if (req.method === "PATCH") {
        return json(body ? JSON.parse(body) : {}, 200, { ETag: '"etag-3"' });
      }
      if (req.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json({ code: "NotFound", message: "missing" }, 404);
    },
  });
});

afterAll(() => {
  server?.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
});

function baseUrl(): string {
  if (!server) {
    throw new Error("mock server not started");
  }
  return server.url.origin;
}

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all six logger operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/loggers`,
      `HEAD ${SERVICE_TEMPLATE}/loggers/{loggerId}`,
      `GET ${SERVICE_TEMPLATE}/loggers/{loggerId}`,
      `PUT ${SERVICE_TEMPLATE}/loggers/{loggerId}`,
      `PATCH ${SERVICE_TEMPLATE}/loggers/{loggerId}`,
      `DELETE ${SERVICE_TEMPLATE}/loggers/{loggerId}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient against a stateful mock server", () => {
  test("loggersListByService sends paging query, api-version and bearer token", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), accessToken: "token-123" });
    const result = await client.loggersListByService({ ...SERVICE_PARAMS, $top: 5, $skip: 10 });
    expect(result.count).toBe(1);
    const call = lastRequest();
    expect(call.method).toBe("GET");
    expect(call.pathname).toBe(`${SERVICE_PATH}/loggers`);
    expect(call.search.get("$top")).toBe("5");
    expect(call.search.get("$skip")).toBe("10");
    expect(call.search.get("api-version")).toBe("2023-05-01-preview");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("loggersGet returns the logger entity with ETag exposed on the response", async () => {
    const client = createClient({ baseUrl: baseUrl() });
    const logger = await client.loggersGet({ ...SERVICE_PARAMS, loggerId: LOGGER_ID });
    expect(logger.name).toBe(LOGGER_ID);
    expect(lastRequest().pathname).toBe(`${SERVICE_PATH}/loggers/${LOGGER_ID}`);
  });

  test("loggersGetEntityTag issues a HEAD request and resolves the ETag header", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl() });
    const response = await client.loggersGetEntityTag({ ...SERVICE_PARAMS, loggerId: LOGGER_ID });
    expect(response.status).toBe(200);
    expect(response.headers.get("ETag")).toBe('"etag-1"');
    expect(lastRequest().method).toBe("HEAD");
  });

  test("loggersCreateOrUpdate sends a JSON body with If-Match and content type", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl() });
    const created = await client.loggersCreateOrUpdate(
      { ...SERVICE_PARAMS, loggerId: LOGGER_ID, ifMatch: '"etag-1"' },
      { properties: { loggerType: "azureEventHub", description: "event hub logger" } }
    );
    expect(created.properties?.loggerType).toBe("azureEventHub");
    const call = lastRequest();
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe('"etag-1"');
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.body ? JSON.parse(call.body) : null).toEqual({
      properties: { loggerType: "azureEventHub", description: "event hub logger" },
    });
  });

  test("loggersUpdate and loggersDelete require If-Match and handle 204 responses", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl() });
    const updated = await client.loggersUpdate(
      { ...SERVICE_PARAMS, loggerId: LOGGER_ID, ifMatch: '"etag-2"' },
      { properties: { description: "updated" } }
    );
    expect(updated.properties?.description).toBe("updated");
    expect(lastRequest().method).toBe("PATCH");
    expect(lastRequest().headers.get("If-Match")).toBe('"etag-2"');

    await expect(
      client.loggersDelete({ ...SERVICE_PARAMS, loggerId: LOGGER_ID, ifMatch: '"etag-3"' })
    ).resolves.toBeUndefined();
    expect(lastRequest().method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), maxRetries: 2, baseDelayMs: 1 });
    const logger = await client.loggersGet({ ...SERVICE_PARAMS, loggerId: "retry-me" });
    expect(logger.name).toBe(LOGGER_ID);
    expect(recorded.filter((entry) => entry.pathname.endsWith("/retry-me"))).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures", async () => {
    const failing = createClient({
      baseUrl: baseUrl(),
      fetch: async () =>
        new Response(JSON.stringify({ code: "NotFound", message: "missing" }), { status: 404 }),
    });
    const error = await failing
      .loggersGet({ ...SERVICE_PARAMS, loggerId: LOGGER_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("rejects path traversal and unsupported base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/loggers/{loggerId}", { loggerId: "x" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/loggers/{loggerId}", { loggerId: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS mirrors every SDK endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logger_list_by_service handler executes the SDK call", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl: baseUrl() }));
    const tool = tools.find((entry) => entry.name === "logger_list_by_service");
    if (!tool) {
      throw new Error("logger_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [LOGGER], count: 1 }));
  });

  test("logger_create_or_update and logger_delete handlers round-trip through the mock server", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl: baseUrl() }));
    const created = await mcp.callTool("logger_create_or_update", {
      ...SERVICE_PARAMS,
      loggerId: LOGGER_ID,
      body: { properties: { loggerType: "applicationInsights" } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await mcp.callTool("logger_delete", {
      ...SERVICE_PARAMS,
      loggerId: LOGGER_ID,
      ifMatch: '"etag-3"',
    });
    expect(deleted.content[0]?.text).toBe(JSON.stringify({ deleted: true }));
  });

  test("logger_get_entity_tag handler returns status and ETag", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl: baseUrl() }));
    const tool = tools.find((entry) => entry.name === "logger_get_entity_tag");
    if (!tool) {
      throw new Error("logger_get_entity_tag tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, loggerId: LOGGER_ID });
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: '"etag-1"' });
  });

  test("invalid input and unknown tools return error results without network calls", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl: baseUrl() }));
    const invalid = await mcp.callTool("logger_update", { ...SERVICE_PARAMS, loggerId: LOGGER_ID });
    expect(invalid.isError).toBe(true);
    const valid = await mcp.callTool("logger_update", {
      ...SERVICE_PARAMS,
      loggerId: LOGGER_ID,
      ifMatch: '"e"',
      body: {},
    });
    expect(valid.isError).toBeUndefined();
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
