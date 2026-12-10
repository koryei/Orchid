import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReportParams,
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

const scope: Pick<ReportParams, "subscriptionId" | "resourceGroupName" | "serviceName"> = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const REPORT_PREFIX =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/reports";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Reports_ListByApi",
      "Reports_ListByUser",
      "Reports_ListByOperation",
      "Reports_ListByProduct",
      "Reports_ListByGeo",
      "Reports_ListBySubscription",
      "Reports_ListByTime",
      "Reports_ListByRequest",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByApi expands path parameters and query options", async () => {
    const payload = { value: [{ name: "api-1", callCountTotal: 7 }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listByApi({
      ...scope,
      filter: "timestamp ge datetime'2020-01-01T00:00:00'",
      top: 5,
      skip: 2,
      orderby: "callCountTotal",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REPORT_PREFIX}/byApi`);
    expect(url.searchParams.get("$filter")).toBe("timestamp ge datetime'2020-01-01T00:00:00'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$orderby")).toBe("callCountTotal");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("every report method hits its own path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const params: ReportParams = { ...scope, filter: "timestamp ge datetime'2020-01-01T00:00:00'", interval: "PT15M" };
    await client.listByUser(params);
    await client.listByOperation(params);
    await client.listByProduct(params);
    await client.listByGeo(params);
    await client.listBySubscription(params);
    await client.listByTime(params);
    await client.listByRequest(params);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${REPORT_PREFIX}/byUser`,
      `${REPORT_PREFIX}/byOperation`,
      `${REPORT_PREFIX}/byProduct`,
      `${REPORT_PREFIX}/byGeo`,
      `${REPORT_PREFIX}/bySubscription`,
      `${REPORT_PREFIX}/byTime`,
      `${REPORT_PREFIX}/byRequest`,
    ]);
    expect(new URL(calls[6]?.url ?? "").searchParams.get("interval")).toBe("PT15M");
  });

  test("listByTime requires an interval", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByTime({ ...scope, filter: "a" })).rejects.toThrow("interval is required");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByGeo({ ...scope, filter: "a" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByRequest({ ...scope, filter: "a" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listByProduct({ ...scope, filter: "a" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscription({ ...scope, filter: "a" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByApi({ ...scope, filter: "a" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reports")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.listByApi({ ...scope, serviceName: "../other", filter: "a" })).toThrow(
      "Invalid path parameter serviceName"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listByApi({ ...scope, filter: "a" })).rejects.toThrow("Invalid CRLF sequence");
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

  test("reports_list_by_api handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "api-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler({ ...scope, filter: "a" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"api-1"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REPORT_PREFIX}/byApi`);
  });

  test("reports_list_by_time validates the required interval", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const missing = await server.callTool("reports_list_by_time", { ...scope, filter: "a" });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("reports_list_by_time", { ...scope, filter: "a", interval: "PT15M" });
    expect(ok.isError).toBeUndefined();
  });

  test("HTTP failures are reported as tool errors", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ message: "bad" }, 401)).fetch }));
    const failure = await server.callTool("reports_list_by_geo", { ...scope, filter: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
