import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  DeleteSchemaInput,
  ListSchemasInput,
  MCP_TOOLS,
  createDeleteSchemaTool,
  createGetSchemaTool,
  createListSchemasTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const BASE = "https://management.azure.com";
const SERVICE_QUERY = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "svc-orchid",
};
const SCHEMA_ID = "schema-1";
const SCHEMAS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const SCHEMAS_PATH =
  `/subscriptions/${SERVICE_QUERY.subscriptionId}/resourceGroups/${SERVICE_QUERY.resourceGroupName}` +
  `/providers/Microsoft.ApiManagement/service/${SERVICE_QUERY.serviceName}/schemas`;

const SCHEMA: Record<string, unknown> = {
  id: `${SCHEMAS_PATH}/${SCHEMA_ID}`,
  name: SCHEMA_ID,
  type: "Microsoft.ApiManagement/service/schemas",
  properties: {
    description: "pet store schema",
    schemaType: "json",
    value: "{\"type\":\"object\"}",
    provisioningState: "Created",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headerRecord[key.toLowerCase()] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) of the spec", () => {
    const expected = [
      `GET ${SCHEMAS_TEMPLATE}`,
      `HEAD ${SCHEMAS_TEMPLATE}/{schemaId}`,
      `GET ${SCHEMAS_TEMPLATE}/{schemaId}`,
      `PUT ${SCHEMAS_TEMPLATE}/{schemaId}`,
      `DELETE ${SCHEMAS_TEMPLATE}/{schemaId}`,
    ];
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(actual).toEqual([...expected].sort());
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    const sdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcp = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcp).toEqual(sdk);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });
});

describe("ApiManagementClient", () => {
  test("listSchemas sends GET with api-version, $filter, $top and $skip", async () => {
    const mock = makeFetch([jsonResponse({ value: [SCHEMA], count: 1 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSchemas({ ...SERVICE_QUERY, filter: "name eq 'schema-1'", top: 5, skip: 2 });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe(SCHEMA_ID);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(SCHEMAS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'schema-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
  });

  test("getSchemaEntityTag issues HEAD and returns the ETag header", async () => {
    const mock = makeFetch([new Response(null, { status: 200, headers: { ETag: "\"abcdef\"" } })]);
    const client = new ApiManagementClient({ fetch: mock.fetch });
    const result = await client.getSchemaEntityTag({ ...SERVICE_QUERY, schemaId: SCHEMA_ID });

    expect(result.status).toBe(200);
    expect(result.etag).toBe("\"abcdef\"");
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${SCHEMAS_PATH}/${SCHEMA_ID}`);
  });

  test("getSchema parses the schema contract", async () => {
    const mock = makeFetch([jsonResponse(SCHEMA)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSchema({ ...SERVICE_QUERY, schemaId: SCHEMA_ID });

    expect(result.properties?.schemaType).toBe("json");
    expect(result.properties?.description).toBe("pet store schema");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateSchema sends PUT with JSON body and If-Match header", async () => {
    const mock = makeFetch([jsonResponse(SCHEMA, 200)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateSchema({
      ...SERVICE_QUERY,
      schemaId: SCHEMA_ID,
      ifMatch: "\"etag-1\"",
      body: { properties: { schemaType: "json", value: "{\"type\":\"object\"}" } },
    });

    expect(result.name).toBe(SCHEMA_ID);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(call?.headers["if-match"]).toBe("\"etag-1\"");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      properties: { schemaType: "json", value: "{\"type\":\"object\"}" },
    });
  });

  test("deleteSchema sends DELETE with the required If-Match header", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteSchema({ ...SERVICE_QUERY, schemaId: SCHEMA_ID, ifMatch: "*" });

    expect(result).toBeUndefined();
    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers["if-match"]).toBe("*");
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SCHEMA),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getSchema({ ...SERVICE_QUERY, schemaId: SCHEMA_ID });

    expect(result.name).toBe(SCHEMA_ID);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without further retries", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSchema({ ...SERVICE_QUERY, schemaId: "missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects path parameters containing traversal characters", async () => {
    const mock = makeFetch([jsonResponse(SCHEMA)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getSchema({ ...SERVICE_QUERY, schemaId: "../../subscriptions" }),
    ).rejects.toThrow("Invalid path parameter: schemaId");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("global_schema_list_by_service validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [SCHEMA], count: 1 })]);
    const tool = createListSchemasTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(SERVICE_QUERY);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.count).toBe(1);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(findTool("global_schema_list_by_service")?.operationId).toBe("GlobalSchema_ListByService");
  });

  test("global_schema_get handler reaches the network through an injected fetch", async () => {
    const mock = makeFetch([jsonResponse(SCHEMA)]);
    const tool = createGetSchemaTool({ fetch: mock.fetch });
    const result = await tool.handler({ ...SERVICE_QUERY, schemaId: SCHEMA_ID });

    expect(result.id).toBe(`${SCHEMAS_PATH}/${SCHEMA_ID}`);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2022-09-01-preview");
  });

  test("global_schema_delete handler issues a DELETE with If-Match", async () => {
    const mock = makeFetch([new Response(null, { status: 200 })]);
    const tool = createDeleteSchemaTool({ fetch: mock.fetch });
    const result = await tool.handler({ ...SERVICE_QUERY, schemaId: SCHEMA_ID, ifMatch: "*" });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers["if-match"]).toBe("*");
  });

  test("global_schema_delete schema requires an If-Match value", () => {
    const rejected = DeleteSchemaInput.safeParse({ ...SERVICE_QUERY, schemaId: SCHEMA_ID });
    expect(rejected.success).toBe(false);
    const accepted = DeleteSchemaInput.safeParse({ ...SERVICE_QUERY, schemaId: SCHEMA_ID, ifMatch: "*" });
    expect(accepted.success).toBe(true);
  });

  test("list schema rejects unknown properties and invalid ranges", () => {
    expect(ListSchemasInput.safeParse({ ...SERVICE_QUERY, unexpected: true }).success).toBe(false);
    expect(ListSchemasInput.safeParse({ ...SERVICE_QUERY, serviceName: "" }).success).toBe(false);
    expect(ListSchemasInput.safeParse({ ...SERVICE_QUERY, top: -1 }).success).toBe(false);
  });

  test("every MCP tool exposes a strict Zod schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });
});
