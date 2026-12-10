import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApimanagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE = "apim-orchid";

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function baseParams(): { subscriptionId: string; resourceGroupName: string; serviceName: string; filter: string } {
  return {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceName: SERVICE,
    filter: "timestamp ge datetime'2022-01-01T00:00:00Z'",
  };
}

describe("SDK endpoint manifest", () => {
  test("declares 8 unique operations covering every OpenAPI path", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(8);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Reports_"))).toBe(true);
  });
});

describe("ApimanagementClient", () => {
  test("lists report records by API with OData query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ count: 1, value: [{ apiId: "echo-api", callCountTotal: 5 }] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const page = await client.reportsListByApi({ ...baseParams(), top: 10, skip: 2, orderby: "callCountTotal" });
    expect(page.count).toBe(1);
    expect(page.value?.[0]?.apiId).toBe("echo-api");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/reports/byApi`
    );
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$orderby")).toBe("callCountTotal");
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("passes the interval for the byTime report", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await client.reportsListByTime({ ...baseParams(), interval: "PT15M" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/reports/byTime")).toBe(true);
    expect(url.searchParams.get("interval")).toBe("PT15M");
  });

  test("returns request report records from the byRequest endpoint", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ requestId: "r1", responseCode: 200, method: "GET" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const page = await client.reportsListByRequest(baseParams());
    expect(page.value?.[0]?.requestId).toBe("r1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/reports/byRequest")).toBe(true);
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await client.reportsListByGeo({ ...baseParams(), resourceGroupName: "rg orchid" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg%20orchid/");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify({ value: [{ userId: "u1" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const page = await client.reportsListByUser(baseParams());
    expect(page.value?.[0]?.userId).toBe("u1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const failure = client.reportsListByProduct(baseParams());
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch,
      accessToken: () => "token-123",
    });
    await client.reportsListBySubscription(baseParams());
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-123");

    const injected = createClient({ baseUrl: "https://management.azure.test", fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.reportsListByGeo(baseParams())).rejects.toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.reportsListByApi(baseParams())).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ count: 1, value: [{ operationId: "op1" }] }) }]);
    const tools = createMcpTools(new ApimanagementClient({ baseUrl: "https://management.azure.test", fetch }));
    const tool = tools.find((entry) => entry.operationId === "Reports_ListByOperation");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ ...baseParams() });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("op1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/reports/byOperation")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const server = createMcpServer(
      new ApimanagementClient({
        baseUrl: "https://management.azure.test",
        fetch: mockFetch([{ body: "{}" }]).fetch,
      })
    );
    const unknown = await server.callTool("reports_missing", {});
    expect(unknown.isError).toBe(true);
    const invalid = await server.callTool("reports_list_by_api", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const extra = await server.callTool("reports_list_by_geo", { ...baseParams(), unexpected: true });
    expect(extra.isError).toBe(true);
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
  });

  test("rejects an invalid byTime interval through the strict schema", async () => {
    const server = createMcpServer(
      new ApimanagementClient({
        baseUrl: "https://management.azure.test",
        fetch: mockFetch([{ body: "{}" }]).fetch,
      })
    );
    const result = await server.callTool("reports_list_by_time", { ...baseParams(), interval: "15 minutes" });
    expect(result.isError).toBe(true);
  });

  test("surfaces transport errors as MCP error results", async () => {
    const server = createMcpServer(
      new ApimanagementClient({
        baseUrl: "https://management.azure.test",
        fetch: mockFetch([{ status: 500, body: JSON.stringify({ error: { code: "InternalError" } }) }]).fetch,
        baseDelayMs: 1,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("reports_list_by_request", baseParams());
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });
});
