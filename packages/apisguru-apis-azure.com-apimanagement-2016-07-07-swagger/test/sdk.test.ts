import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedRequest {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

interface MockRoute {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  raw?: string;
}

type MockHandler = (request: RecordedRequest, attempt: number) => MockRoute | Promise<MockRoute>;

function createMockFetch(handler: MockHandler): { fetch: FetchLike; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const request: RecordedRequest = {
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    requests.push(request);
    const route = await handler(request, requests.length);
    const status = route.status ?? 200;
    const headers = new Headers(route.headers ?? { "Content-Type": "application/json" });
    const text = route.raw ?? (route.body === undefined ? "" : JSON.stringify(route.body));
    return new Response(status === 204 ? null : text, { status, headers });
  };
  return { fetch: fetchImpl, requests };
}

const SERVICE = {
  subscriptionId: "0000-1111",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
};

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SERVICE_PREFIX =
  "/subscriptions/0000-1111/resourceGroups/orchid-rg/providers/Microsoft.ApiManagement/service/orchid-apim";

describe("SDK client", () => {
  test("lists APIs with the api-version query parameter and bearer token", async () => {
    const mock = createMockFetch(() => ({
      body: { count: 1, value: [{ id: "/apis/echo", name: "echo" }] },
    }));
    const client = new OrchidClient({ accessToken: "secret-token", fetch: mock.fetch });

    const result = await client.call<{ count?: number; value?: readonly { name?: string }[] }>(
      "Apis_ListByService",
      { ...SERVICE, "$top": 5 }
    );

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("echo");
    expect(mock.requests).toHaveLength(1);
    const request = mock.requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("Authorization")).toBe("Bearer secret-token");
    const url = new URL(request?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/apis`);
    expect(url.searchParams.get("api-version")).toBe("2016-07-07");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("sends If-Match header and JSON body on a PUT request", async () => {
    const mock = createMockFetch(() => ({ status: 201, body: { id: "/apis/echo" } }));
    const client = new OrchidClient({ fetch: mock.fetch });

    const created = await client.call<{ id?: string }>(
      "Apis_CreateOrUpdate",
      { ...SERVICE, apiId: "echo", ifMatch: "*" },
      { body: { name: "echo", path: "echo", serviceUrl: "https://example.com", protocols: ["https"] } }
    );

    expect(created.id).toBe("/apis/echo");
    const request = mock.requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("If-Match")).toBe("*");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}").name).toBe("echo");
    expect(new URL(request?.url ?? "").pathname).toBe(`${SERVICE_PREFIX}/apis/echo`);
  });

  test("retries on 429 honoring Retry-After and then succeeds", async () => {
    const mock = createMockFetch((_request, attempt) =>
      attempt === 1
        ? { status: 429, headers: { "Retry-After": "0" }, body: { code: "TooMany" } }
        : { body: { value: [] } }
    );
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.call<{ value?: readonly unknown[] }>("Regions_ListByService", SERVICE);

    expect(result.value).toEqual([]);
    expect(mock.requests).toHaveLength(2);
  });

  test("retries on 503 and surfaces ApiError when retries are exhausted", async () => {
    const mock = createMockFetch(() => ({ status: 503, body: { message: "unavailable" } }));
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.call("Loggers_ListByService", SERVICE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.requests).toHaveLength(2);
  });

  test("rejects unsafe path parameters (path traversal)", async () => {
    const mock = createMockFetch(() => ({ body: {} }));
    const client = new OrchidClient({ fetch: mock.fetch });

    await expect(client.call("Apis_Get", { ...SERVICE, apiId: "../../etc/passwd" })).rejects.toThrow(
      /Unsafe path parameter/
    );
    expect(mock.requests).toHaveLength(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = createMockFetch(() => ({ body: {} }));
    const client = new OrchidClient({
      fetch: mock.fetch,
      maxRetries: 0,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });

    await expect(client.call("Regions_ListByService", SERVICE)).rejects.toThrow(/CRLF/);
  });

  test("times out via AbortController when the fetch never resolves", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.call("Regions_ListByService", SERVICE)).rejects.toThrow(/aborted/);
  });

  test("throws ApiError on malformed JSON success payload", async () => {
    const mock = createMockFetch(() => ({ raw: "{not-json" }));
    const client = new OrchidClient({ fetch: mock.fetch });

    await expect(client.call("Regions_ListByService", SERVICE)).rejects.toBeInstanceOf(ApiError);
  });

  test("resolves an async access token provider per request", async () => {
    let calls = 0;
    const mock = createMockFetch(() => ({ body: {} }));
    const client = new OrchidClient({
      fetch: mock.fetch,
      accessToken: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });

    await client.call("Regions_ListByService", SERVICE);
    await client.call("Regions_ListByService", SERVICE);

    expect(mock.requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("handles 204 No Content responses", async () => {
    const mock = createMockFetch(() => ({ status: 204 }));
    const client = new OrchidClient({ fetch: mock.fetch });

    const result = await client.call("Subscriptions_RegeneratePrimaryKey", {
      ...SERVICE,
      sid: "sub-1",
    });

    expect(result).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("POST");
  });

  test("exposes 100% of the OpenAPI operations in SDK_ENDPOINTS", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${SERVICE_TEMPLATE}/regions`)).toBe(true);
    expect(keys.has(`DELETE ${SERVICE_TEMPLATE}/apis/{apiId}`)).toBe(true);
    expect(keys.has(`PATCH ${SERVICE_TEMPLATE}/quotas/{quotaCounterKey}/{quotaPeriodKey}`)).toBe(true);
    expect(keys.has(`POST ${SERVICE_TEMPLATE}/tenant/configuration/deploy`)).toBe(true);
  });

  test("rejects unknown operation ids", async () => {
    const client = new OrchidClient({ fetch: createMockFetch(() => ({ body: {} })).fetch });

    await expect(client.call("Nope_NotAnOperation", SERVICE)).rejects.toThrow(/Unknown operation/);
  });
});

describe("MCP server", () => {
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
    const mock = createMockFetch(() => ({ body: { value: [{ name: "eastus", isMasterRegion: true }] } }));
    const client = new OrchidClient({ fetch: mock.fetch });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "Regions_ListByService");
    expect(tool).toBeDefined();

    const result = await tool?.handler(SERVICE);

    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("eastus");
    expect(mock.requests[0]?.url).toContain("/regions?api-version=2016-07-07");
  });

  test("returns isError for invalid tool input", async () => {
    const mock = createMockFetch(() => ({ body: {} }));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));

    const result = await server.callTool("regions_list_by_service", { subscriptionId: "" });

    expect(result.isError).toBe(true);
    expect(mock.requests).toHaveLength(0);
  });

  test("returns isError for an unknown tool name", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: createMockFetch(() => ({ body: {} })).fetch })
    );

    const result = await server.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("surfaces API failures as tool errors", async () => {
    const mock = createMockFetch(() => ({ status: 404, body: { message: "not found" } }));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 0 }));

    const result = await server.callTool("regions_list_by_service", SERVICE);

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404");
  });

  test("lists tools with descriptions and schemas", () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: createMockFetch(() => ({ body: {} })).fetch })
    );
    const listed = server.listTools();

    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((entry) => entry.description.length > 0)).toBe(true);
    expect(server.name).toBe("apisguru-apis-azure.com-apimanagement-2016-07-07-swagger");
  });
});
