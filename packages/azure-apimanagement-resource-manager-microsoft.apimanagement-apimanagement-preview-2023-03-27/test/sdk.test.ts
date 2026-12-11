import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "../src/index";
import { MCP_TOOLS, createMcpTools, schemaFor } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let retryAttempts = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        auth: request.headers.get("authorization") ?? "",
      });
      if (url.pathname.endsWith("/retry-me")) {
        retryAttempts += 1;
        if (retryAttempts < 3) {
          return new Response("try again", { status: 503, headers: { "retry-after": "0" } });
        }
        return new Response(JSON.stringify({ retried: retryAttempts }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/tag-id")) {
        return new Response(JSON.stringify({ id: "/tag-id" }), {
          status: 200,
          headers: { "content-type": "application/json", etag: "W/\"1\"" },
        });
      }
      return new Response(JSON.stringify({ value: [{ id: "one" }], ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): ApiManagementClient {
  return createClient({
    baseUrl,
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "apim-1",
    tokenProvider: () => "token-1",
    baseDelayMs: 1,
  });
}

describe("endpoint catalogue", () => {
  test("covers every spec operation with unique operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBe(90);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const first = SDK_ENDPOINTS[0];
    expect(first?.method).toBe("GET");
    expect(first?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis"
    );
  });

  test("buildUrl encodes parameters and rejects unsafe segments", () => {
    const url = buildUrl("https://management.azure.com", "/a/{subscriptionId}/b", { subscriptionId: "s 1" }, { x: true });
    expect(url.pathname).toBe("/a/s%201/b");
    expect(url.searchParams.get("x")).toBe("true");
    expect(() => buildUrl("https://management.azure.com", "/a/{id}", { id: "../escape" })).toThrow();
    expect(() => buildUrl("https://management.azure.com", "/a/{id}", {})).toThrow();
  });
});

describe("SDK client", () => {
  test("sends a GET with api-version, bearer token and path defaults", async () => {
    const client = makeClient();
    const result = await client.call("Api_ListByService", { query: { "$top": 5 } });
    expect(result).toEqual({ value: [{ id: "one" }], ok: true });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apis");
    expect(last?.query).toContain("api-version=2023-03-01-preview");
    expect(last?.query).toContain("%24top=5");
    expect(last?.auth).toBe("Bearer token-1");
  });

  test("sends a PUT body as JSON to a parameterised path", async () => {
    const client = makeClient();
    await client.call("Api_CreateOrUpdate", {
      pathParams: { apiId: "my-api" },
      body: { properties: { displayName: "Demo" } },
      headers: { "If-Match": "abc" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path.endsWith("/apis/my-api")).toBe(true);
    expect(last?.body).toBe(JSON.stringify({ properties: { displayName: "Demo" } }));
  });

  test("retries 503 responses and then succeeds", async () => {
    const client = makeClient();
    const result = await client.request("GET", "/retry-me");
    expect(result).toEqual({ retried: 3 });
    expect(retryAttempts).toBe(3);
  });

  test("throws a typed ApiError for non-retryable failures", async () => {
    const client = makeClient();
    const error = await client.request("GET", "/missing").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("callAt reaches the same operation as call by index", async () => {
    const client = makeClient();
    await client.callAt(0);
    const last = recorded[recorded.length - 1];
    expect(last?.path.endsWith("/apis")).toBe(true);
  });
});

describe("MCP tools", () => {
  test("every endpoint has a tool with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(90);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK request", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((t) => t.operationId === "Tag_GetByApi");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ pathParams: { apiId: "a", tagId: "tag-id" } });
    expect(result).toEqual({ id: "/tag-id" });
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apis/a/tags/tag-id"
    );
  });

  test("schemas accept valid input and reject unknown keys", () => {
    const schema = schemaFor("/apis/{apiId}/operations/{operationId}");
    expect(schema.safeParse({ pathParams: { apiId: "a", operationId: "b" } }).success).toBe(true);
    expect(schema.safeParse({ bogus: 1 }).success).toBe(false);
    expect(schema.safeParse({ pathParams: { apiId: 1 } }).success).toBe(false);
  });

  test("handler rejects input that fails the schema", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools[0];
    const error = await Promise.resolve(tool?.handler({ weird: true } as never)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
  });
});
