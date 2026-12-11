import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type McpToolResult,
} from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly authorization: string | null;
  readonly body: string;
}

interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

const RETRY_PATH_MARKER = "retry-me";
const FAILURE_PATH_MARKER = "explode";

function startMockServer(): MockServer {
  const requests: RecordedRequest[] = [];
  let retryHits = 0;
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const query: Record<string, string> = {};
      for (const [key, value] of url.searchParams) query[key] = value;
      requests.push({
        method: request.method,
        path: url.pathname,
        query,
        authorization: request.headers.get("Authorization"),
        body: await request.text(),
      });
      if (url.pathname.includes(RETRY_PATH_MARKER) && retryHits === 0) {
        retryHits += 1;
        return new Response(JSON.stringify({ message: "throttled" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.pathname.includes(FAILURE_PATH_MARKER)) {
        return new Response(JSON.stringify({ error: "broken" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ id: "api-1", name: "echo" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => server.stop(true),
  };
}

function textOf(result: McpToolResult): string {
  const first = result.content[0];
  return first === undefined ? "" : first.text;
}

const SUBSCRIPTION = "sub-1";
const RESOURCE_GROUP = "rg-1";
const SERVICE = "svc-1";
const API_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis";

const serviceParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE,
};

describe("azure apimanagement SDK", () => {
  let mock: MockServer;

  beforeAll(() => {
    mock = startMockServer();
  });

  afterAll(() => {
    mock.stop();
  });

  test("covers every OpenAPI operation exactly once in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${API_PATH}`)).toBe(true);
    expect(keys.has(`PUT ${API_PATH}/{apiId}`)).toBe(true);
    expect(keys.has(`HEAD ${API_PATH}/{apiId}`)).toBe(true);
    expect(keys.has(`GET ${API_PATH}/{apiId}?export=true`)).toBe(true);
  });

  test("GET list operation sends auth header, api-version and path params", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "token-123" });
    const result = await client.call("Api_ListByService", { pathParams: serviceParams });
    expect(result).toEqual({ id: "api-1", name: "echo" });
    const last = mock.requests[mock.requests.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/apis`
    );
    expect(last?.query["api-version"]).toBe("2019-12-01-preview");
    expect(last?.authorization).toBe("Bearer token-123");
  });

  test("PUT operation serialises the JSON body", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    await client.call("Api_CreateOrUpdate", {
      pathParams: { ...serviceParams, apiId: "api-1" },
      query: { "If-Match": "etag-1" },
      body: { properties: { displayName: "Echo" } },
    });
    const last = mock.requests[mock.requests.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.query["If-Match"]).toBe("etag-1");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ properties: { displayName: "Echo" } });
  });

  test("HEAD and DELETE operations handle empty responses", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const head = await client.call("Api_GetEntityTag", { pathParams: { ...serviceParams, apiId: "api-1" } });
    expect(head).toBeUndefined();
    const deleted = await client.call("Api_Delete", { pathParams: { ...serviceParams, apiId: "api-1" } });
    expect(deleted).toBeUndefined();
    expect(mock.requests[mock.requests.length - 1]?.method).toBe("DELETE");
  });

  test("retries a 429 response and honours Retry-After", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
    const result = await client.call("Api_ListByService", {
      pathParams: { ...serviceParams, serviceName: RETRY_PATH_MARKER },
    });
    expect(result).toEqual({ id: "api-1", name: "echo" });
    const hits = mock.requests.filter((request) => request.path.includes(RETRY_PATH_MARKER));
    expect(hits.length).toBe(2);
  });

  test("throws ApiError for a non-retryable server error", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const failing = client.call("Api_ListByService", {
      pathParams: { ...serviceParams, serviceName: FAILURE_PATH_MARKER },
    });
    await expect(failing).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    expect(() => client.expandPath("/apis/{apiId}", { apiId: "../secrets" })).toThrow();
    expect(() => client.expandPath("/apis/{apiId}", {})).toThrow();
    await expect(client.call("Does_Not_Exist")).rejects.toThrow();
  });

  test("MCP tools mirror every SDK endpoint with a usable schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "Api_ListByService");
    expect(listTool?.inputSchema.safeParse(serviceParams).success).toBe(true);
    expect(listTool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("MCP tool handler calls the SDK and reports errors", async () => {
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const server = createMcpServer(client);
    const ok = await server.callTool("api_list_by_service", serviceParams);
    expect(ok.isError).toBeUndefined();
    expect(textOf(ok)).toContain("api-1");
    const missing = await server.callTool("api_list_by_service", {});
    expect(missing.isError).toBe(true);
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
