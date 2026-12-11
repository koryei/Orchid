import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { LoggerClient, SDK_ENDPOINTS, ApiError } from "../src/client.js";
import { MCP_TOOLS, createLoggerTools, findTool } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  pathname: string;
  search: string;
  authorization: string;
  ifMatch: string | null;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const logger = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/loggers/logger1",
  name: "logger1",
  type: "Microsoft.ApiManagement/service/loggers",
  properties: { loggerType: "azureEventHub", description: "test logger" },
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization") ?? "",
        ifMatch: request.headers.get("if-match"),
        body,
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { code: "ResourceNotFound" } }, { status: 404 });
      }
      if (url.pathname.endsWith("/loggers")) {
        return Response.json({ value: [logger], count: 1 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
      }
      if (request.method === "GET") {
        return Response.json(logger);
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return Response.json(logger);
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response("bad request", { status: 400 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): LoggerClient {
  return new LoggerClient({ baseUrl, token: "secret-token", maxRetries: 0 });
}

const scope = { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc" };
const loggerScope = { ...scope, loggerId: "logger1" };

describe("logger SDK", () => {
  test("lists loggers with OData query parameters", async () => {
    const result = await client().listLoggers({ ...scope, top: 5, skip: 1, filter: "name eq 'logger1'" });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("logger1");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/loggers"
    );
    expect(last?.search).toContain("%24top=5");
    expect(last?.search).toContain("api-version=2023-09-01-preview");
    expect(last?.authorization).toBe("Bearer secret-token");
  });

  test("gets a logger by identifier", async () => {
    const result = await client().getLogger(loggerScope);
    expect(result.name).toBe("logger1");
    expect(recorded[recorded.length - 1]?.pathname).toEndWith("/loggers/logger1");
  });

  test("reads the entity tag via HEAD", async () => {
    const meta = await client().getEntityTag(loggerScope);
    expect(meta.etag).toBe("etag-1");
    expect(recorded[recorded.length - 1]?.method).toBe("HEAD");
  });

  test("creates or updates a logger with a JSON body and If-Match", async () => {
    const result = await client().createOrUpdateLogger(
      { ...loggerScope, ifMatch: "etag-0" },
      { properties: { loggerType: "azureEventHub" } }
    );
    expect(result.properties?.loggerType).toBe("azureEventHub");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.ifMatch).toBe("etag-0");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ properties: { loggerType: "azureEventHub" } });
  });

  test("updates and deletes a logger", async () => {
    await client().updateLogger(loggerScope, { properties: { description: "updated" } });
    expect(recorded[recorded.length - 1]?.method).toBe("PATCH");
    await client().deleteLogger(loggerScope);
    expect(recorded[recorded.length - 1]?.method).toBe("DELETE");
  });

  test("rejects path traversal in path parameters", async () => {
    await expect(client().getLogger({ ...scope, loggerId: "../admin" })).rejects.toThrow(
      /path traversal/
    );
  });

  test("surfaces HTTP errors as ApiError", async () => {
    await expect(client().getLogger({ ...scope, loggerId: "missing" })).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool surface", () => {
  test("SDK_ENDPOINTS covers all six logger operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    expect(SDK_ENDPOINTS.map((e) => e.operationId).sort()).toEqual([
      "Logger_CreateOrUpdate",
      "Logger_Delete",
      "Logger_Get",
      "Logger_GetEntityTag",
      "Logger_ListByService",
      "Logger_Update",
    ]);
  });

  test("every MCP tool rejects empty input through its Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    expect(findTool("logger_get")?.method).toBe("GET");
    expect(findTool("logger_delete")?.method).toBe("DELETE");
  });

  test("MCP handlers reach the mock server through the SDK", async () => {
    const tools = createLoggerTools({ baseUrl, maxRetries: 0 });
    const getTool = tools.find((tool) => tool.name === "logger_get");
    expect(getTool).toBeDefined();
    const parsed = getTool?.inputSchema.safeParse({ ...scope, loggerId: "logger1" });
    expect(parsed?.success).toBe(true);
    if (getTool && parsed?.success) {
      const result = await getTool.handler(parsed.data);
      expect((result as { name?: string }).name).toBe("logger1");
    }
  });
});
