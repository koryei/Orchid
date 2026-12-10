import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  APIS_BY_TAGS_PATH,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, ListByTagsInputSchema, callTool, getTool } from "../src/mcp";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status: number;
  readonly body: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(plan: readonly MockResponse[]): {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  let index = 0;
  const fetchImpl = async (url: string, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    requests.push({
      url,
      method: String(init?.method ?? "GET"),
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = plan[Math.min(index, plan.length - 1)];
    index += 1;
    if (!next) {
      throw new Error("mock fetch plan is empty");
    }
    return new Response(next.body, { status: next.status, headers: next.headers ?? {} });
  };
  return { fetch: fetchImpl, requests };
}

const collectionBody = JSON.stringify({
  value: [
    {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/apisByTags/petstore",
      name: "petstore",
      type: "Microsoft.ApiManagement/service/apisByTags",
      tagValue: "petstore",
      properties: { api: { name: "petstore", properties: { displayName: "Pet Store", path: "pet" } } },
    },
  ],
  count: 1,
  nextLink: "https://management.azure.com/next-page",
});

const noSleep = async (): Promise<void> => undefined;

describe("ApiManagementClient", () => {
  test("SDK_ENDPOINTS covers the apisByTags operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const [endpoint] = SDK_ENDPOINTS;
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(APIS_BY_TAGS_PATH);
    expect(endpoint?.operationId).toBe("Api_ListByTags");
  });

  test("buildUrl encodes path parameters and query values", () => {
    const client = new ApiManagementClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl({
      method: "GET",
      path: APIS_BY_TAGS_PATH,
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg 1", serviceName: "svc/1" },
      query: { "$filter": "name eq 'a'", $top: 5, $skip: 0, includeNotTaggedApis: true, skipMe: undefined },
    });
    const parsed = new URL(url);
    expect(parsed.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.ApiManagement/service/svc%2F1/apisByTags"
    );
    expect(parsed.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(parsed.searchParams.get("$top")).toBe("5");
    expect(parsed.searchParams.get("$skip")).toBe("0");
    expect(parsed.searchParams.get("includeNotTaggedApis")).toBe("true");
    expect(parsed.searchParams.has("skipMe")).toBe(false);
  });

  test("apiListByTags sends GET with auth headers and parses the collection", async () => {
    const mock = mockFetch([{ status: 200, body: collectionBody, headers: { "content-type": "application/json" } }]);
    const client = createClient({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "svc",
      accessToken: "token-value",
      apiKey: "key-value",
      fetch: mock.fetch,
    });
    const result = await client.apiListByTags({ filter: "name eq 'petstore'", top: 10 });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.tagValue).toBe("petstore");
    expect(result.nextLink).toBe("https://management.azure.com/next-page");

    const [request] = mock.requests;
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-value");
    expect(request?.headers.get("ocp-apim-subscription-key")).toBe("key-value");
    const url = new URL(String(request?.url));
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'petstore'");
  });

  test("retries a 429 response honoring Retry-After before succeeding", async () => {
    const mock = mockFetch([
      { status: 429, body: "{\"error\":\"throttled\"}", headers: { "retry-after": "0" } },
      { status: 200, body: collectionBody },
    ]);
    const delays: number[] = [];
    const client = createClient({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "svc",
      fetch: mock.fetch,
      sleep: async (ms) => {
        delays.push(ms);
      },
    });
    const result = await client.apiListByTags();
    expect(result.count).toBe(1);
    expect(mock.requests.length).toBe(2);
    expect(delays.length).toBe(1);
  });

  test("throws ApiError on a non-retryable failure status", async () => {
    const mock = mockFetch([{ status: 404, body: "{\"error\":\"missing\"}" }]);
    const client = createClient({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "svc",
      fetch: mock.fetch,
      sleep: noSleep,
    });
    await expect(client.apiListByTags()).rejects.toBeInstanceOf(ApiError);
    expect(mock.requests.length).toBe(1);
  });

  test("aborts the request when the caller signal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const seen: boolean[] = [];
    const client = createClient({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "svc",
      fetch: async (_url, init) => {
        seen.push(Boolean(init?.signal?.aborted));
        return new Response(collectionBody, { status: 200 });
      },
    });
    await client.apiListByTags({ signal: controller.signal });
    expect(seen).toEqual([true]);
  });

  test("rejects when a path parameter is missing", () => {
    const client = new ApiManagementClient();
    expect(() =>
      client.buildUrl({ method: "GET", path: APIS_BY_TAGS_PATH, pathParams: { subscriptionId: "sub" } })
    ).toThrow(/Missing path parameter/);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes the apisByTags tool with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = getTool("api_list_by_tags");
    expect(tool).toBeDefined();
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(APIS_BY_TAGS_PATH);
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(ListByTagsInputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" }).success).toBe(
      true
    );
    expect(ListByTagsInputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r" }).success).toBe(false);
    expect(
      ListByTagsInputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n", extra: 1 }).success
    ).toBe(false);
  });

  test("callTool invokes the SDK through the tool handler", async () => {
    const mock = mockFetch([{ status: 200, body: collectionBody }]);
    const client = createClient({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "svc",
      fetch: mock.fetch,
    });
    const result = await callTool(
      "api_list_by_tags",
      { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc", includeNotTaggedApis: true },
      { client }
    );
    const collection = result as { count?: number };
    expect(collection.count).toBe(1);
    const url = new URL(String(mock.requests[0]?.url));
    expect(url.searchParams.get("includeNotTaggedApis")).toBe("true");
    expect(url.pathname).toContain("/service/svc/apisByTags");
  });

  test("callTool rejects invalid input and unknown tool names", async () => {
    await expect(callTool("api_list_by_tags", { subscriptionId: "sub" })).rejects.toThrow();
    await expect(callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
