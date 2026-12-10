import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  REPORTS_PREFIX_PATHS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/reports";

const SAMPLE_PAGE = {
  count: 1,
  nextLink: "",
  value: [
    {
      apiId: "/apis/5600b59475ff190048040001",
      callCountTotal: 14,
      name: "Echo API",
      timestamp: "2017-06-03T00:15:00Z",
    },
  ],
};

const SAMPLE_REQUESTS = {
  count: 1,
  value: [
    {
      method: "GET",
      requestId: "63e7119c-26aa-433c-96d7-f6f3267ff52f",
      responseCode: 404,
      url: "https://apimService1.azure-api.net/echo/resource",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${REPORTS_PREFIX_PATHS.byApi}`,
      `GET ${REPORTS_PREFIX_PATHS.byGeo}`,
      `GET ${REPORTS_PREFIX_PATHS.byOperation}`,
      `GET ${REPORTS_PREFIX_PATHS.byProduct}`,
      `GET ${REPORTS_PREFIX_PATHS.byRequest}`,
      `GET ${REPORTS_PREFIX_PATHS.bySubscription}`,
      `GET ${REPORTS_PREFIX_PATHS.byTime}`,
      `GET ${REPORTS_PREFIX_PATHS.byUser}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Reports_ListByApi",
      "Reports_ListByGeo",
      "Reports_ListByOperation",
      "Reports_ListByProduct",
      "Reports_ListByRequest",
      "Reports_ListBySubscription",
      "Reports_ListByTime",
      "Reports_ListByUser",
    ]);
  });
});

describe("OrchidClient", () => {
  test("reportsListByApi decodes the paged payload and hits the template path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.reportsListByApi({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/byApi`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("every report method targets its own OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const params = { resourceGroupName: "rg1", serviceName: "apimService1" };
    await client.reportsListByApi(params);
    await client.reportsListByGeo(params);
    await client.reportsListByOperation(params);
    await client.reportsListByProduct(params);
    await client.reportsListByRequest(params);
    await client.reportsListBySubscription(params);
    await client.reportsListByTime({ ...params, interval: "PT15M" });
    await client.reportsListByUser(params);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${BASE_PATH}/byApi`,
      `${BASE_PATH}/byGeo`,
      `${BASE_PATH}/byOperation`,
      `${BASE_PATH}/byProduct`,
      `${BASE_PATH}/byRequest`,
      `${BASE_PATH}/bySubscription`,
      `${BASE_PATH}/byTime`,
      `${BASE_PATH}/byUser`,
    ]);
  });

  test("forwards $filter, $top, $skip and the by-time interval", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.reportsListByTime({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "timestamp ge datetime'2017-06-01T00:00:00'",
      top: 10,
      skip: 5,
      interval: "PT15M",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("timestamp ge datetime'2017-06-01T00:00:00'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("interval")).toBe("PT15M");
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/", subscriptionId: "s/1" });
    await client.reportsListByGeo({ resourceGroupName: "rg one", serviceName: "svc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/reports/byGeo")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.reportsListByApi({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .reportsListBySubscription({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.reportsListByProduct({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.reportsListByRequest({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.reportsListByUser({ resourceGroupName: "rg1", serviceName: "svc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects empty path parameters, cross-origin URLs and unsupported protocols", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      client.resolvePath(REPORTS_PREFIX_PATHS.byApi, { subscriptionId: "s", resourceGroupName: "", serviceName: "x" })
    ).toThrow("Path parameter must not be empty");
    expect(() => client.buildUrl("//evil.test/reports/byApi")).toThrow("URL origin mismatch (SSRF blocked)");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => insecure.buildUrl("/reports/byApi")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.reportsListByTime({ resourceGroupName: "rg1", serviceName: "svc", interval: "PT15M" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects an empty by-time interval", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.reportsListByTime({ resourceGroupName: "rg1", serviceName: "svc", interval: "" })
    ).rejects.toThrow("interval must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_list_by_request handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_REQUESTS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_request");
    if (!tool) {
      throw new Error("reports_list_by_request tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_REQUESTS);
  });

  test("reports_list_by_time handler forwards the interval", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("reports_list_by_time", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      interval: "PT15M",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("PT15M");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("reports_list_by_api", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_api", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
