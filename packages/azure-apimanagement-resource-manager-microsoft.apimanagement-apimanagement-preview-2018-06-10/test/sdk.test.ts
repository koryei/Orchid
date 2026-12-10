import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const servicePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const SERVICE_PREFIX =
  "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
  });

  it("lists report records by API with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ apiId: "echo", callCountTotal: 12 }], count: 1, nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Reports_ListByApi({
      path: servicePath,
      query: { "$filter": "timestamp ge datetime'2024-01-01'", "$top": 5, "$skip": 0 },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/reports/byApi`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("timestamp ge datetime'2024-01-01'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("Reports_ListByGeo", {
        path: { subscriptionId: "s", resourceGroupName: "r", serviceName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "serviceName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ value: [] });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Reports_ListByRequest({ path: servicePath, query: { "$filter": "x" } });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Reports_ListByUser({ path: servicePath, query: { "$filter": "x" } })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.Reports_ListByProduct({ path: servicePath, query: { "$filter": "x" } });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.Reports_ListByTime({ path: servicePath, query: { interval: "PT15M" } })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.Reports_ListByApi({ path: servicePath, query: { "$filter": "a" } }),
      client.Reports_ListBySubscription({ path: servicePath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: servicePath, unexpected: true }).success).toBe(false);
    }
  });

  it("enforces the required $filter and interval parameters declared by the spec", () => {
    const byApi = MCP_TOOLS.find((tool) => tool.operationId === "Reports_ListByApi");
    expect(byApi?.inputSchema.safeParse({ path: servicePath }).success).toBe(false);
    expect(byApi?.inputSchema.safeParse({ path: servicePath, query: { filter: "x" } }).success).toBe(
      true
    );
    const byGeo = MCP_TOOLS.find((tool) => tool.operationId === "Reports_ListByGeo");
    expect(byGeo?.inputSchema.safeParse({ path: servicePath }).success).toBe(true);
    const byTime = MCP_TOOLS.find((tool) => tool.operationId === "Reports_ListByTime");
    expect(byTime?.inputSchema.safeParse({ path: servicePath }).success).toBe(false);
    expect(byTime?.inputSchema.safeParse({ path: servicePath, query: { interval: "PT15M" } }).success).toBe(
      true
    );
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("apimanagement_reports_list_by_operation", {
      path: servicePath,
      query: { filter: "apiId eq 'echo'", top: 3, skip: 0 },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/reports/byOperation")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("apiId eq 'echo'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("forwards the interval query and conditional headers", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_reports_list_by_time", {
      path: servicePath,
      query: { interval: "PT1H", apiVersion: "2018-06-01-preview" },
      headers: { "If-Match": "*" },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/reports/byTime")).toBe(true);
    expect(url.searchParams.get("interval")).toBe("PT1H");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(requests[0]?.headers.get("if-match")).toBe("*");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const byApi = MCP_TOOLS.find((tool) => tool.operationId === "Reports_ListByApi");
    expect(byApi).toBeDefined();
    await expect(byApi?.handler({ path: servicePath, query: { top: "many" } })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("apimanagement_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
