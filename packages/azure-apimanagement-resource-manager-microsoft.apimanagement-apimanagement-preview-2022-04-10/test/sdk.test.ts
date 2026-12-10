import { describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementApiError,
  DEFAULT_API_VERSION,
  ENDPOINTS,
  PRODUCTS_BY_TAGS_PATH,
  SDK_ENDPOINTS,
  buildUrl,
  pathParamNames,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records calls and replays scripted responses. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.test",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SERVICE_PATH = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const BASE_PATH =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/productsByTags";

const TAG_RESOURCE_COLLECTION = {
  value: [{ id: "/products/starter", name: "starter", properties: { displayName: "Starter" } }],
  nextLink: "https://management.azure.test/next",
  count: 1,
};

describe("ApiManagementClient", () => {
  test("listProductsByTags issues an authenticated GET with the default api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, TAG_RESOURCE_COLLECTION));
    const client = makeClient(fetch);
    const result = await client.listProductsByTags(SERVICE_PATH);
    expect(result).toEqual(TAG_RESOURCE_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://management.azure.test${BASE_PATH}?api-version=${DEFAULT_API_VERSION}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listProductsByTags forwards every documented query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listProductsByTags(SERVICE_PATH, {
      $filter: "name eq 'starter'",
      $top: 5,
      $skip: 10,
      includeNotTaggedProducts: true,
      "api-version": "2022-04-01-preview",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$filter")).toBe("name eq 'starter'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(url.searchParams.get("includeNotTaggedProducts")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("retries a 429 response honoring x-ms-retry-after-ms and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { code: "TooManyRequests" } }, { "x-ms-retry-after-ms": "1" })
        : jsonResponse(200, TAG_RESOURCE_COLLECTION)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listProductsByTags(SERVICE_PATH);
    expect(result).toEqual(TAG_RESOURCE_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiManagementApiError with status, request id and ARM error body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(
        404,
        { error: { code: "ResourceNotFound", message: "The service was not found." } },
        { "x-ms-request-id": "req-123" }
      )
    );
    const client = makeClient(fetch);
    const err: unknown = await client.listProductsByTags(SERVICE_PATH).catch((e: unknown) => e);
    expect(err instanceof ApiManagementApiError).toBe(true);
    const apiError = err as ApiManagementApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.requestId).toBe("req-123");
    expect((apiError.body as { error: { code: string } }).error.code).toBe("ResourceNotFound");
  });

  test("callOperation rejects unknown operation ids", () => {
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    expect(() => client.callOperation("Service_Get")).toThrow("Unknown operation");
  });

  test("refreshes the bearer token through getToken on every request", async () => {
    let issued = 0;
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = new ApiManagementClient({
      baseUrl: "https://management.azure.test",
      getToken: () => `token-${++issued}`,
      fetch,
      maxRetries: 0,
    });
    await client.listProductsByTags(SERVICE_PATH);
    await client.listProductsByTags(SERVICE_PATH);
    expect(issued).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.test",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub/1", resourceGroupName: "rg one" },
      { $top: 5, $skip: undefined }
    );
    expect(url).toBe("https://management.azure.test/subscriptions/sub%2F1/resourceGroups/rg%20one?%24top=5");
  });

  test("rejects traversal segments and non-http protocols", () => {
    expect(() =>
      buildUrl("https://management.azure.test", PRODUCTS_BY_TAGS_PATH, {
        subscriptionId: "../../admin",
        resourceGroupName: "rg",
        serviceName: "svc",
      })
    ).toThrow();
    expect(() => buildUrl("file:///etc/passwd", PRODUCTS_BY_TAGS_PATH)).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() =>
      buildUrl("https://management.azure.test", PRODUCTS_BY_TAGS_PATH, { subscriptionId: "sub" })
    ).toThrow("Missing required path parameter: resourceGroupName");
  });

  test("keeps CR and LF out of the resolved URL", () => {
    const url = buildUrl("https://management.azure.test", PRODUCTS_BY_TAGS_PATH, SERVICE_PATH, {
      $filter: "name\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("pathParamNames lists every placeholder in order", () => {
    expect(pathParamNames(PRODUCTS_BY_TAGS_PATH)).toEqual([
      "subscriptionId",
      "resourceGroupName",
      "serviceName",
    ]);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS).toHaveLength(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("Product_ListByTags handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, TAG_RESOURCE_COLLECTION));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "Product_ListByTags",
      { ...SERVICE_PATH, $top: 1, includeNotTaggedProducts: false },
      client
    );
    expect(result).toEqual(TAG_RESOURCE_COLLECTION);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("includeNotTaggedProducts")).toBe("false");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("Product_ListByTags");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SERVICE_PATH, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SERVICE_PATH, $top: "five" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SERVICE_PATH, serviceName: "a/b" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SERVICE_PATH, $top: 5 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    await expect(callMcpTool("Service_Get", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
