import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedRequest {
  method: string;
  url: URL;
  headers: Headers;
  body: string | null;
}

interface MockReply {
  status?: number;
  body?: unknown;
  raw?: string;
  headers?: Record<string, string>;
}

type MockHandler = (request: RecordedRequest, attempt: number) => MockReply | Promise<MockReply>;

interface MockServer {
  baseUrl: string;
  requests: RecordedRequest[];
  stop(): void;
}

const servers: MockServer[] = [];

function startMockServer(handler: MockHandler): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const body = hasBody ? await req.text() : null;
      const recorded: RecordedRequest = {
        method: req.method,
        url: new URL(req.url),
        headers: req.headers,
        body,
      };
      requests.push(recorded);
      const reply = await handler(recorded, requests.length);
      const headers = new Headers(reply.headers ?? { "Content-Type": "application/json" });
      const status = reply.status ?? 200;
      const text = reply.raw ?? (reply.body === undefined ? "" : JSON.stringify(reply.body));
      if (status === 204 || text.length === 0) {
        return new Response(null, { status, headers });
      }
      return new Response(text, { status, headers });
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

const SERVICE = {
  subscriptionId: "0000-1111",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
};

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SCHEMA_PATH =
  "/subscriptions/0000-1111/resourceGroups/orchid-rg/providers/Microsoft.ApiManagement/service/orchid-apim/schemas";

describe("SDK client over a real mock HTTP server", () => {
  test("lists schemas with api-version, bearer token and OData paging", async () => {
    const mock = startMockServer(() => ({
      body: { count: 1, value: [{ name: "petstore", properties: { schemaType: "json" } }] },
    }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "secret-token" });

    const result = await client.call<{ count?: number; value?: readonly { name?: string }[] }>(
      "GlobalSchema_ListByService",
      { ...SERVICE, $top: 5, $skip: 0 }
    );

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("petstore");
    expect(mock.requests).toHaveLength(1);
    const request = mock.requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(request?.url.pathname).toBe(SCHEMA_PATH);
    expect(request?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(request?.url.searchParams.get("$top")).toBe("5");
  });

  test("issues a HEAD entity-tag request and returns the empty body", async () => {
    const mock = startMockServer(() => ({ headers: { ETag: "W/\"tag-1\"" } }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });

    const result = await client.call("GlobalSchema_GetEntityTag", { ...SERVICE, schemaId: "petstore" });

    expect(result).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("HEAD");
    expect(mock.requests[0]?.url.pathname).toBe(`${SCHEMA_PATH}/petstore`);
  });

  test("sends If-Match and a JSON body on PUT create-or-update", async () => {
    const mock = startMockServer(() => ({ status: 201, body: { id: "/schemas/petstore" } }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });

    const created = await client.call<{ id?: string }>(
      "GlobalSchema_CreateOrUpdate",
      { ...SERVICE, schemaId: "petstore", ifMatch: "*" },
      { body: { properties: { schemaType: "json", document: { type: "object" } } } }
    );

    expect(created.id).toBe("/schemas/petstore");
    const request = mock.requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("If-Match")).toBe("*");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}").properties.schemaType).toBe("json");
  });

  test("deletes a schema with the required If-Match header", async () => {
    const mock = startMockServer(() => ({ status: 204 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });

    const result = await client.call("GlobalSchema_Delete", {
      ...SERVICE,
      schemaId: "petstore",
      ifMatch: "W/\"tag-1\"",
    });

    expect(result).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
    expect(mock.requests[0]?.headers.get("If-Match")).toBe("W/\"tag-1\"");
  });

  test("retries on 429 honoring Retry-After and then succeeds", async () => {
    const mock = startMockServer((_request, attempt) =>
      attempt === 1
        ? { status: 429, headers: { "Retry-After": "0" }, body: { code: "TooMany" } }
        : { body: { value: [] } }
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.call<{ value?: readonly unknown[] }>("GlobalSchema_ListByService", SERVICE);

    expect(result.value).toEqual([]);
    expect(mock.requests).toHaveLength(2);
  });

  test("surfaces ApiError with status and body on 404", async () => {
    const mock = startMockServer(() => ({ status: 404, body: { message: "missing" } }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });

    const failure = client.call("GlobalSchema_Get", { ...SERVICE, schemaId: "nope" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ message: "missing" });
    }
  });

  test("rejects path traversal in a path parameter before any request", async () => {
    const mock = startMockServer(() => ({ body: {} }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });

    await expect(
      client.call("GlobalSchema_Get", { ...SERVICE, schemaId: "../../etc/passwd" })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(mock.requests).toHaveLength(0);
  });

  test("exposes 100% of the OpenAPI operations in SDK_ENDPOINTS", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${SERVICE_TEMPLATE}/schemas`)).toBe(true);
    expect(keys.has(`HEAD ${SERVICE_TEMPLATE}/schemas/{schemaId}`)).toBe(true);
    expect(keys.has(`GET ${SERVICE_TEMPLATE}/schemas/{schemaId}`)).toBe(true);
    expect(keys.has(`PUT ${SERVICE_TEMPLATE}/schemas/{schemaId}`)).toBe(true);
    expect(keys.has(`DELETE ${SERVICE_TEMPLATE}/schemas/{schemaId}`)).toBe(true);
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("invokes the SDK through a tool handler", async () => {
    const mock = startMockServer(() => ({ body: { value: [{ name: "petstore" }] } }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "GlobalSchema_ListByService");
    expect(tool).toBeDefined();

    const result = await tool?.handler(SERVICE);

    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("petstore");
    expect(mock.requests[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("returns isError for invalid tool input without calling the API", async () => {
    const mock = startMockServer(() => ({ body: {} }));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));

    const result = await server.callTool("global_schema_list_by_service", { subscriptionId: "" });

    expect(result.isError).toBe(true);
    expect(mock.requests).toHaveLength(0);
  });

  test("returns isError for an unknown tool name", async () => {
    const mock = startMockServer(() => ({ body: {} }));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));

    const result = await server.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("surfaces API failures as tool errors", async () => {
    const mock = startMockServer(() => ({ status: 500, body: { message: "boom" } }));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }));

    const result = await server.callTool("global_schema_list_by_service", SERVICE);

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  test("lists tools with descriptions and schemas", () => {
    const mock = startMockServer(() => ({ body: {} }));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const listed = server.listTools();

    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((entry) => entry.description.length > 0)).toBe(true);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-43"
    );
  });
});
