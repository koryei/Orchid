import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Hit {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

const hits: Hit[] = [];
let retryBudget = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SUB = "sub-1";
const RG = "rg-1";
const SERVICE = "apim-1";

const TEMPLATE_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const TEMPLATE_SCHEMA = `${TEMPLATE_SCOPE}/{schemaId}`;
const SCOPE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/schemas`;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = await request.text();
      hits.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      });

      if (retryBudget > 0) {
        retryBudget -= 1;
        return jsonResponse({ error: { message: "slow down" } }, 429, { "Retry-After": "0" });
      }
      if (url.pathname.includes("missing")) {
        return jsonResponse({ error: { code: "NotFound" } }, 404);
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "PUT") {
        return jsonResponse(JSON.parse(body) as unknown, 200, { ETag: '"etag-2"' });
      }
      if (url.pathname === SCOPE_PATH) {
        return jsonResponse({ value: [{ name: "schema-one" }], count: 1 });
      }
      return jsonResponse({ name: "schema-one", properties: { schemaType: "json" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(options: { maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    accessToken: "token-1",
    maxRetries: options.maxRetries ?? 0,
    baseDelayMs: 1,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_SCOPE}`,
      `HEAD ${TEMPLATE_SCHEMA}`,
      `GET ${TEMPLATE_SCHEMA}`,
      `PUT ${TEMPLATE_SCHEMA}`,
      `DELETE ${TEMPLATE_SCHEMA}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSchemas forwards odata filters and the api-version", async () => {
    hits.length = 0;
    const result = await client().listSchemas({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      filter: "name eq 'schema-one'",
      top: 10,
      skip: 2,
    });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("schema-one");
    const hit = hits[0];
    if (!hit) throw new Error("no request recorded");
    expect(hit.method).toBe("GET");
    expect(hit.pathname).toBe(SCOPE_PATH);
    expect(hit.search.get("api-version")).toBe("2023-05-01-preview");
    expect(hit.search.get("$filter")).toBe("name eq 'schema-one'");
    expect(hit.search.get("$top")).toBe("10");
    expect(hit.search.get("$skip")).toBe("2");
    expect(hit.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getSchemaEntityTag returns the ETag header of a HEAD response", async () => {
    hits.length = 0;
    const etag = await client().getSchemaEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      schemaId: "schema-one",
    });
    expect(etag).toBe('"etag-1"');
    expect(hits[0]?.method).toBe("HEAD");
    expect(hits[0]?.pathname).toBe(`${SCOPE_PATH}/schema-one`);
  });

  test("getSchema decodes the JSON contract", async () => {
    hits.length = 0;
    const schema = await client().getSchema({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      schemaId: "schema-one",
    });
    expect(schema.name).toBe("schema-one");
    expect(schema.properties).toEqual({ schemaType: "json" });
    expect(hits[0]?.method).toBe("GET");
  });

  test("createOrUpdateSchema sends the body and If-Match", async () => {
    hits.length = 0;
    const updated = await client().createOrUpdateSchema(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        schemaId: "schema-one",
        ifMatch: '"etag-1"',
      },
      { properties: { schemaType: "json", value: "{}" } }
    );
    const hit = hits[0];
    if (!hit) throw new Error("no request recorded");
    expect(hit.method).toBe("PUT");
    expect(hit.headers.get("If-Match")).toBe('"etag-1"');
    expect(hit.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(hit.body)).toEqual({ properties: { schemaType: "json", value: "{}" } });
    expect(updated.properties).toEqual({ schemaType: "json", value: "{}" });
  });

  test("deleteSchema resolves on 204 and sends If-Match", async () => {
    hits.length = 0;
    await expect(
      client().deleteSchema({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        schemaId: "schema-one",
        ifMatch: '"etag-1"',
      })
    ).resolves.toBeUndefined();
    expect(hits[0]?.method).toBe("DELETE");
    expect(hits[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("retries 429 responses honouring Retry-After", async () => {
    hits.length = 0;
    retryBudget = 1;
    const result = await client({ maxRetries: 1 }).getSchema({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      schemaId: "schema-one",
    });
    expect(result.name).toBe("schema-one");
    expect(hits).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures", async () => {
    hits.length = 0;
    const error = await client()
      .getSchema({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        schemaId: "missing",
      })
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(hits).toHaveLength(1);
  });

  test("rejects path traversal segments and cross-origin base URLs", async () => {
    await expect(
      client().getSchema({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        schemaId: "../escape",
      })
    ).rejects.toThrow("Invalid schemaId");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/schemas")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    hits.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "global_schema_list_by_service");
    if (!tool) throw new Error("list tool missing");
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("schema-one");
    expect(hits[0]?.pathname).toBe(SCOPE_PATH);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const mcpServer = createMcpServer(client());
    const invalid = await mcpServer.callTool("global_schema_create_or_update", { schemaId: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await mcpServer.callTool("global_schema_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      schemaId: "missing",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete handler executes and unknown tools return an error", async () => {
    hits.length = 0;
    const mcpServer = createMcpServer(client());
    const deleted = await mcpServer.callTool("global_schema_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      schemaId: "schema-one",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(hits[0]?.method).toBe("DELETE");
    const unknown = await mcpServer.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcpServer.listTools()).toHaveLength(5);
  });
});
