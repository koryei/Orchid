import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  TAG_RESOURCES_PATH,
  type FetchLike,
} from "../src/index";
import { createMcpServer } from "../src/mcp";

interface CapturedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
}

interface MockHandle {
  readonly fetch: FetchLike;
  readonly calls: CapturedRequest[];
}

function mockFetch(
  responder: (call: CapturedRequest, index: number) => Response
): MockHandle {
  const calls: CapturedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const call: CapturedRequest = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ETag: '"etag-1"' },
  });
}

const SERVICE_PARAMS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: TAG_RESOURCES_PATH,
      operationId: "TagResource_ListByService",
    });
  });
});

describe("OrchidClient.tagResourceListByService", () => {
  test("builds the templated URL with api-version and returns the parsed collection", async () => {
    const mock = mockFetch(() =>
      jsonResponse({ value: [{ id: "/tags/1", name: "tag-one", type: "Microsoft.ApiManagement/tagResources" }] })
    );
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.tagResourceListByService(SERVICE_PARAMS);

    expect(result.value?.[0]?.name).toBe("tag-one");
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(
      `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/${SERVICE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}/tagResources`
    );
    expect(call?.url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData $filter, $top and $skip query parameters", async () => {
    const mock = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch: mock.fetch });
    await client.tagResourceListByService({
      ...SERVICE_PARAMS,
      filter: "name eq 'tag-one'",
      top: 10,
      skip: 5,
    });

    const params = mock.calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'tag-one'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const mock = mockFetch((_call, index) => {
      if (index === 0) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return jsonResponse({ value: [{ name: "after-retry" }] });
    });
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.tagResourceListByService(SERVICE_PARAMS);

    expect(mock.calls).toHaveLength(2);
    expect(result.value?.[0]?.name).toBe("after-retry");
  });

  test("throws ApiError for a non-retryable failure status", async () => {
    const mock = mockFetch(() => jsonResponse({ error: { code: "NotFound", message: "missing" } }, 404));
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });

    let caught: unknown = null;
    try {
      await client.tagResourceListByService(SERVICE_PARAMS);
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect(caught instanceof ApiError ? caught.status : 0).toBe(404);
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(TAG_RESOURCES_PATH, {
        subscriptionId: "..",
        resourceGroupName: "rg",
        serviceName: "apim",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    let caught: unknown = null;
    try {
      await client.tagResourceListByService(SERVICE_PARAMS);
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect(caught instanceof Error ? caught.message : "").toContain("CRLF");
  });
});

describe("MCP tool handlers", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(TAG_RESOURCES_PATH);
    expect(tool?.inputSchema.safeParse({ ...SERVICE_PARAMS }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ...SERVICE_PARAMS, unexpected: 1 }).success).toBe(false);
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const mock = mockFetch(() => jsonResponse({ value: [{ name: "via-mcp" }] }));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("tag_resource_list_by_service", { ...SERVICE_PARAMS, top: 1 });

    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    const text = result.content[0]?.text ?? "";
    expect(text).toContain("via-mcp");
    expect(mock.calls[0]?.url.searchParams.get("$top")).toBe("1");
  });

  test("handler reports validation failures as error results", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool("tag_resource_list_by_service", { subscriptionId: "" });
    expect(result.isError).toBe(true);
  });

  test("unknown tool names produce an error result", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
