import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementReportsClient,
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

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-apim",
  serviceName: "apim-contoso",
};

const sampleReport = {
  count: 1,
  value: [
    {
      apiId: "/apis/petstore",
      operationId: "getPets",
      callCountSuccess: 12,
      callCountTotal: 14,
      bandwidth: 4096,
      apiTimeAvg: 8.5,
    },
  ],
  nextLink: "https://management.azure.com/next?api-version=2022-09-01-preview",
};

const reportsTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const reportsPath =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-apim" +
  "/providers/Microsoft.ApiManagement/service/apim-contoso/reports";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${reportsTemplate}/byApi`,
      `GET ${reportsTemplate}/byUser`,
      `GET ${reportsTemplate}/byOperation`,
      `GET ${reportsTemplate}/byProduct`,
      `GET ${reportsTemplate}/byGeo`,
      `GET ${reportsTemplate}/bySubscription`,
      `GET ${reportsTemplate}/byTime`,
      `GET ${reportsTemplate}/byRequest`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Reports_"))).toBe(true);
  });
});

describe("ApiManagementReportsClient", () => {
  test("listReportsByApi builds the ARM path with filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleReport));
    const client = new ApiManagementReportsClient({ fetch, token: "tok" });
    const report = await client.listReportsByApi(scope, {
      filter: "timestamp ge datetime'2024-01-01T00:00:00'",
      top: 10,
      skip: 5,
      orderby: "callCountSuccess",
    });
    expect(report.count).toBe(1);
    expect(report.value[0]?.callCountSuccess).toBe(12);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${reportsPath}/byApi`);
    expect(url.searchParams.get("$filter")).toBe("timestamp ge datetime'2024-01-01T00:00:00'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("callCountSuccess");
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("every report operation hits its own path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const query = { filter: "timestamp ge datetime'2024-01-01T00:00:00'" };
    await client.listReportsByUser(scope, query);
    await client.listReportsByOperation(scope, query);
    await client.listReportsByProduct(scope, query);
    await client.listReportsByGeo(scope, query);
    await client.listReportsBySubscription(scope, query);
    await client.listReportsByRequest(scope, query);
    expect(calls.map((call) => new URL(call.url).pathname.slice(reportsPath.length))).toEqual([
      "/byUser",
      "/byOperation",
      "/byProduct",
      "/byGeo",
      "/bySubscription",
      "/byRequest",
    ]);
  });

  test("listReportsByTime forwards the required interval", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleReport));
    const client = new ApiManagementReportsClient({ fetch, baseUrl: "https://example.test/arm" });
    await client.listReportsByTime(scope, {
      filter: "timestamp ge datetime'2024-01-01T00:00:00'",
      interval: "PT15M",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/arm${reportsPath}/byTime`);
    expect(url.searchParams.get("interval")).toBe("PT15M");
  });

  test("rejects path traversal, missing parameters and foreign origins", async () => {
    const client = new ApiManagementReportsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listReportsByApi({ ...scope, serviceName: "../secret" }, { filter: "x" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.listReportsByApi({ ...scope, subscriptionId: "a/b" }, { filter: "x" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(`${reportsTemplate}/byApi`, { subscriptionId: "s" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new ApiManagementReportsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
  });

  test("retries 429 honouring Retry-After, then retries 503 before failing", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApiManagementReportsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReportsByGeo(scope, { filter: "x" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const failingClient = new ApiManagementReportsClient({
      fetch: failing.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failingClient
      .listReportsByGeo(scope, { filter: "x" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ApiManagementReportsClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.listReportsByProduct(scope, { filter: "x" })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new ApiManagementReportsClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listReportsByUser(scope, { filter: "x" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection and forwards the caller abort signal", async () => {
    const injected = new ApiManagementReportsClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listReportsByGeo(scope, { filter: "x" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortable = new ApiManagementReportsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortable.listReportsByGeo(scope, { filter: "x" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_list_by_api handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleReport));
    const tools = createMcpTools(new ApiManagementReportsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler({ ...scope, filter: "x" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleReport));
  });

  test("reports_list_by_time validates interval and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ApiManagementReportsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("reports_list_by_time", { ...scope, filter: "x" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const badInterval = await server.callTool("reports_list_by_time", {
      ...scope,
      filter: "x",
      interval: "15 minutes",
    });
    expect(badInterval.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_time", {
      ...scope,
      filter: "x",
      interval: "PT15M",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools covers every endpoint", async () => {
    const server = createMcpServer(
      new ApiManagementReportsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("azure-apimanagement");
    expect(server.version).toBe("2022-09-01-preview");
  });
});
