import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  ifMatch: string | null;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function lastCall(): Recorded {
  const call = recorded[recorded.length - 1];
  if (!call) {
    throw new Error("no request recorded");
  }
  return call;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        ifMatch: request.headers.get("If-Match"),
        authorization: request.headers.get("Authorization"),
        contentType: request.headers.get("Content-Type"),
        body,
      });
      const entity = {
        id: url.pathname,
        type: "Microsoft.ApiManagement/service/namedValues",
        name: "kv-name",
        properties: { displayName: "kv-name", secret: false },
      };
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-head\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-deleted\"" } });
      }
      if (url.pathname.endsWith("/listValue")) {
        return Response.json({ value: "secret-value" }, { status: 200, headers: { ETag: "\"etag-secret\"" } });
      }
      if (url.pathname.endsWith("/refreshSecret")) {
        return Response.json(entity, {
          status: 202,
          headers: { ETag: "\"etag-refresh\"", location: "https://management.azure.com/refresh/1" },
        });
      }
      if (url.pathname.endsWith("/namedValues")) {
        return Response.json({ value: [entity], nextLink: "https://management.azure.com/next" });
      }
      if (request.method === "PUT") {
        return Response.json(entity, { status: 201, headers: { ETag: "\"etag-put\"" } });
      }
      if (request.method === "PATCH") {
        return Response.json(entity, { status: 200, headers: { ETag: "\"etag-patch\"" } });
      }
      return Response.json(entity, { status: 200, headers: { ETag: "\"etag-get\"" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const resourcePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/namedValues";

describe("SDK endpoint manifest", () => {
  test("covers all 8 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/refreshSecret"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("NamedValue_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNamedValues sends scope, odata and api-version query parameters", async () => {
    const client = createClient({ baseUrl, token: "tok-1" });
    const result = await client.listNamedValues({ ...scope, filter: "displayName eq 'a'", top: 2, skip: 1 });
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.path).toBe(resourcePath);
    const search = new URLSearchParams(call.search);
    expect(search.get("$filter")).toBe("displayName eq 'a'");
    expect(search.get("$top")).toBe("2");
    expect(search.get("$skip")).toBe("1");
    expect(search.get("api-version")).toBe("2023-05-01-preview");
    expect(call.authorization).toBe("Bearer tok-1");
    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      value: [expect.objectContaining({ name: "kv-name" })],
      nextLink: "https://management.azure.com/next",
    });
  });

  test("getNamedValueEntityTag reads the ETag header from HEAD", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.getNamedValueEntityTag({ ...scope, namedValueId: "kv-name" });
    expect(lastCall().method).toBe("HEAD");
    expect(result.etag).toBe("\"etag-head\"");
    expect(result.status).toBe(200);
  });

  test("createOrUpdateNamedValue sends JSON body with If-Match", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.createOrUpdateNamedValue({
      ...scope,
      namedValueId: "kv-name",
      body: { properties: { displayName: "kv-name", value: "v" } },
      ifMatch: "*",
    });
    const call = lastCall();
    expect(call.method).toBe("PUT");
    expect(call.ifMatch).toBe("*");
    expect(call.contentType).toBe("application/json");
    expect(JSON.parse(call.body)).toEqual({ properties: { displayName: "kv-name", value: "v" } });
    expect(result.status).toBe(201);
    expect(result.etag).toBe("\"etag-put\"");
  });

  test("updateNamedValue requires If-Match and returns entity", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.updateNamedValue({
      ...scope,
      namedValueId: "kv-name",
      body: { properties: { tags: ["a"] } },
      ifMatch: "\"etag-get\"",
    });
    expect(lastCall().method).toBe("PATCH");
    expect(lastCall().ifMatch).toBe("\"etag-get\"");
    expect(result.etag).toBe("\"etag-patch\"");
  });

  test("deleteNamedValue and secret operations hit the right paths", async () => {
    const client = new OrchidClient({ baseUrl });
    const deleted = await client.deleteNamedValue({ ...scope, namedValueId: "kv-name", ifMatch: "*" });
    expect(lastCall().method).toBe("DELETE");
    expect(deleted.etag).toBe("\"etag-deleted\"");

    const secret = await client.listNamedValueSecret({ ...scope, namedValueId: "kv-name" });
    expect(lastCall().method).toBe("POST");
    expect(lastCall().path.endsWith("/namedValues/kv-name/listValue")).toBe(true);
    expect(secret.body).toEqual({ value: "secret-value" });

    const refreshed = await client.refreshNamedValueSecret({ ...scope, namedValueId: "kv-name" });
    expect(lastCall().path.endsWith("/namedValues/kv-name/refreshSecret")).toBe(true);
    expect(refreshed.status).toBe(202);
    expect(refreshed.location).toBe("https://management.azure.com/refresh/1");
  });

  test("rejects missing path parameters and non-http protocols", async () => {
    const client = new OrchidClient({ baseUrl });
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/namedValues")).toThrow("Unsupported protocol");
    await expect(client.getNamedValue({ ...scope, namedValueId: "" })).rejects.toThrow("Missing path parameter");
  });

  test("surfaces ApiError with status and body for failures", async () => {
    const failing = Bun.serve({
      port: 0,
      fetch: () => Response.json({ error: { code: "NotFound" } }, { status: 404 }),
    });
    try {
      const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${failing.port}`, maxRetries: 0 });
      const error = await client.getNamedValue({ ...scope, namedValueId: "missing" }).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(404);
        expect(error.body).toEqual({ error: { code: "NotFound" } });
      }
    } finally {
      failing.stop(true);
    }
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("named_value_list_by_service handler executes the SDK call", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "named_value_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { status: number };
    expect(payload.status).toBe(200);
  });

  test("server validates input and reports HTTP failures as tool errors", async () => {
    const failing = Bun.serve({
      port: 0,
      fetch: () => Response.json({ error: { code: "Unauthorized" } }, { status: 401 }),
    });
    try {
      const server = createMcpServer(new OrchidClient({ baseUrl: `http://127.0.0.1:${failing.port}`, maxRetries: 0 }));
      const invalid = await server.callTool("named_value_get", { ...scope, namedValueId: "" });
      expect(invalid.isError).toBe(true);
      const failure = await server.callTool("named_value_get", { ...scope, namedValueId: "kv-name" });
      expect(failure.isError).toBe(true);
      expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
      expect(server.listTools()).toHaveLength(8);
      const unknown = await server.callTool("nope", {});
      expect(unknown.isError).toBe(true);
    } finally {
      failing.stop(true);
    }
  });

  test("named_value_create_or_update handler forwards the body", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "named_value_create_or_update");
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({ ...scope, namedValueId: "kv-name", body: { properties: { value: "v" } } });
    expect(result.isError).toBeUndefined();
    expect(lastCall().method).toBe("PUT");
    expect(JSON.parse(lastCall().body)).toEqual({ properties: { value: "v" } });
  });
});
