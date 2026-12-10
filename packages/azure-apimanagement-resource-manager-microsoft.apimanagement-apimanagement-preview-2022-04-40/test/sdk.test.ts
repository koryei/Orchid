import { describe, expect, test } from "bun:test";
import {
  OrchidApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, callTool, configureMcpServer } from "../src/mcp";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
    ...init,
  });
}

function mockFetch(handler: (request: RecordedRequest) => Response): {
  fetch: typeof fetch;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const request: RecordedRequest = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return handler(request);
  }) as unknown as typeof fetch;
  return { fetch: impl, requests };
}

const scope = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-apis",
  serviceName: "apim-prod",
  schemaId: "schema-1",
};

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every operation exposed by the client", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(5);
    expect(new Set(keys).size).toBe(5);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas`,
    );
    expect(keys).toContain(
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}`,
    );
  });
});

describe("OrchidClient", () => {
  test("listSchemas builds the request URL with api-version and OData paging", async () => {
    const { fetch, requests } = mockFetch(() =>
      jsonResponse({ value: [{ name: "schema-1" }], count: 1 }),
    );
    const client = new OrchidClient({ ...scope, fetch, accessToken: "token-abc" });
    const result = await client.listSchemas({
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      filter: "name eq 'schema-1'",
      top: 10,
      skip: 5,
    });

    expect(result.count).toBe(1);
    const request = requests[0];
    expect(request).toBeDefined();
    expect(request?.method).toBe("GET");
    const url = new URL(String(request?.url));
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-apis/providers/Microsoft.ApiManagement/service/apim-prod/schemas",
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'schema-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(request?.headers["authorization"]).toBe("Bearer token-abc");
  });

  test("getSchemaEntityTag surfaces the ETag header from a HEAD response", async () => {
    const { fetch, requests } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: '"q1w2e3"' } }),
    );
    const client = createClient({ subscriptionId: scope.subscriptionId, fetch });
    const tag = await client.getSchemaEntityTag(scope);

    expect(tag.etag).toBe('"q1w2e3"');
    expect(requests[0]?.method).toBe("HEAD");
    expect(String(requests[0]?.url)).toContain("/schemas/schema-1?api-version=2022-04-01-preview");
  });

  test("getSchema parses the schema contract payload", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({
        id: "/schemas/schema-1",
        name: "schema-1",
        properties: { schemaType: "json", value: "{}" },
      }),
    );
    const client = new OrchidClient({ subscriptionId: scope.subscriptionId, fetch });
    const schema = await client.getSchema(scope);

    expect(schema.name).toBe("schema-1");
    expect(schema.properties?.schemaType).toBe("json");
  });

  test("createOrUpdateSchema sends the JSON body with an If-Match header", async () => {
    const { fetch, requests } = mockFetch(() =>
      jsonResponse({ name: "schema-1", properties: { schemaType: "xml" } }),
    );
    const client = new OrchidClient({ subscriptionId: scope.subscriptionId, fetch });
    const result = await client.createOrUpdateSchema({
      ...scope,
      ifMatch: '"etag-1"',
      body: { properties: { schemaType: "xml", value: "<root/>" } },
    });

    expect(result.properties?.schemaType).toBe("xml");
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers["if-match"]).toBe('"etag-1"');
    expect(request?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(String(request?.body))).toEqual({
      properties: { schemaType: "xml", value: "<root/>" },
    });
  });

  test("deleteSchema issues DELETE with the required If-Match header", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ subscriptionId: scope.subscriptionId, fetch });
    await client.deleteSchema({ ...scope, ifMatch: '"etag-2"' });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.headers["if-match"]).toBe('"etag-2"');
  });

  test("error responses raise OrchidApiError with the service error code", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse(
        { error: { code: "ResourceNotFound", message: "Schema was not found." } },
        { status: 404 },
      ),
    );
    const client = new OrchidClient({ subscriptionId: scope.subscriptionId, fetch });
    let caught: unknown;
    try {
      await client.getSchema(scope);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(OrchidApiError);
    const apiError = caught as OrchidApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFound");
  });

  test("an async access token provider is resolved before each request", async () => {
    const { fetch, requests } = mockFetch(() => jsonResponse({ value: [] }));
    let calls = 0;
    const client = new OrchidClient({
      subscriptionId: scope.subscriptionId,
      fetch,
      accessToken: async () => {
        calls += 1;
        return `rotating-${calls}`;
      },
    });
    await client.listSchemas({ resourceGroupName: scope.resourceGroupName, serviceName: scope.serviceName });
    await client.listSchemas({ resourceGroupName: scope.resourceGroupName, serviceName: scope.serviceName });

    expect(requests[0]?.headers["authorization"]).toBe("Bearer rotating-1");
    expect(requests[1]?.headers["authorization"]).toBe("Bearer rotating-2");
  });

  test("request options abort signal is forwarded to fetch", async () => {
    const controller = new AbortController();
    let seenSignal: AbortSignal | undefined;
    const impl = (async (_input: string | URL | Request, init?: RequestInit) => {
      seenSignal = init?.signal ?? undefined;
      return jsonResponse({ value: [] });
    }) as unknown as typeof fetch;
    const client = new OrchidClient({ subscriptionId: scope.subscriptionId, fetch: impl });
    await client.listSchemas(
      { resourceGroupName: scope.resourceGroupName, serviceName: scope.serviceName },
      { signal: controller.signal },
    );

    expect(seenSignal).toBe(controller.signal);
  });
});

describe("MCP tools", () => {
  test("every tool declares a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
  });

  test("input schemas reject unknown properties", () => {
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: "sub-123",
      resourceGroupName: "rg-apis",
      serviceName: "apim-prod",
      unexpected: true,
    });
    expect(parsed?.success).toBe(false);
  });

  test("global_schema_list_by_service handler calls the SDK", async () => {
    const { fetch, requests } = mockFetch(() => jsonResponse({ value: [{ name: "schema-1" }] }));
    configureMcpServer({ fetch, baseUrl: "https://management.azure.com", accessToken: "mcp-token" });
    const result = await callTool("global_schema_list_by_service", {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      top: 5,
    });

    expect(result.ok).toBe(true);
    expect(requests[0]?.method).toBe("GET");
    expect(requests[0]?.headers["authorization"]).toBe("Bearer mcp-token");
  });

  test("global_schema_get handler returns the parsed schema", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ name: "schema-1" }));
    configureMcpServer({ fetch });
    const result = await callTool("global_schema_get", scope);

    expect(result.ok).toBe(true);
    expect((result.result as { name?: string }).name).toBe("schema-1");
  });

  test("global_schema_create_or_update handler forwards the body", async () => {
    const { fetch, requests } = mockFetch(() => jsonResponse({ name: "schema-1" }));
    configureMcpServer({ fetch });
    const result = await callTool("global_schema_create_or_update", {
      ...scope,
      ifMatch: '"etag-1"',
      body: { properties: { schemaType: "json", value: "{}" } },
    });

    expect(result.ok).toBe(true);
    expect(requests[0]?.method).toBe("PUT");
    expect(requests[0]?.headers["if-match"]).toBe('"etag-1"');
  });

  test("global_schema_delete handler reports the deleted schema", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    configureMcpServer({ fetch });
    const result = await callTool("global_schema_delete", { ...scope, ifMatch: '"etag-2"' });

    expect(result.ok).toBe(true);
    expect(result.result).toEqual({ deleted: true, schemaId: "schema-1" });
  });

  test("global_schema_get_entity_tag handler returns the ETag", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: '"abc"' } }),
    );
    configureMcpServer({ fetch });
    const result = await callTool("global_schema_get_entity_tag", scope);

    expect(result.ok).toBe(true);
    expect(result.result).toEqual({ etag: '"abc"' });
  });

  test("handlers report API failures without throwing", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ error: { code: "Forbidden", message: "no access" } }, { status: 403 }),
    );
    configureMcpServer({ fetch });
    const result = await callTool("global_schema_get", scope);

    expect(result.ok).toBe(false);
    expect(result.error).toContain("403");
  });

  test("callTool rejects malformed arguments and unknown tools", async () => {
    const malformed = await callTool("global_schema_get", { subscriptionId: "sub-123" });
    expect(malformed.ok).toBe(false);
    const unknown = await callTool("not_a_tool", {});
    expect(unknown.ok).toBe(false);
  });
});
