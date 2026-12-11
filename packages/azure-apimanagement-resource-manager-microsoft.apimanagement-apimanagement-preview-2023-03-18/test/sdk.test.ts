import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceScope,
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

const SCOPE: ServiceScope = {
  subscriptionId: "0000-1111",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const SERVICE_PATH =
  "/subscriptions/0000-1111/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/reports";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(8);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Reports_ListBy"))).toBe(true);
    for (const segment of [
      "byApi",
      "byUser",
      "byOperation",
      "byProduct",
      "byGeo",
      "bySubscription",
      "byTime",
      "byRequest",
    ]) {
      expect(SDK_ENDPOINTS.some((e) => e.path.endsWith(`/reports/${segment}`))).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("listReportsByApi builds the ARM path and OData query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ apiId: "a1", callCountTotal: 3 }], count: 1 }));
    const client = new OrchidClient({ fetch });
    const result = await client.listReportsByApi(SCOPE, {
      filter: "timestamp ge datetime'2023-01-01T00:00:00'",
      top: 10,
      skip: 5,
      orderby: "callCountTotal desc",
    });
    expect(result.value?.[0]?.["apiId"]).toBe("a1");
    expect(result.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/byApi`);
    expect(url.searchParams.get("$filter")).toContain("timestamp ge");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("callCountTotal desc");
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and honours api-version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: "secret-token", apiVersion: "2022-08-01" });
    await client.listReportsByUser(SCOPE, { filter: "userId eq 'u1'", apiVersion: "2023-03-01-preview" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/byUser`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listReportsByTime forwards the required interval", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ interval: "PT1H" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listReportsByTime(SCOPE, { filter: "timestamp ge datetime'2023-01-01T00:00:00'", interval: "PT1H" });
    expect(result.value?.[0]?.["interval"]).toBe("PT1H");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/byTime`);
    expect(url.searchParams.get("interval")).toBe("PT1H");
  });

  test("listReportsByRequest returns the request report collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ apiId: "a1", url: "/x" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listReportsByRequest(SCOPE, { filter: "apiId eq 'a1'" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/byRequest`);
  });

  test("every report operation targets its own path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const query = { filter: "timestamp ge datetime'2023-01-01T00:00:00'" };
    await client.listReportsByApi(SCOPE, query);
    await client.listReportsByOperation(SCOPE, query);
    await client.listReportsByProduct(SCOPE, query);
    await client.listReportsByGeo(SCOPE, query);
    await client.listReportsBySubscription(SCOPE, query);
    const paths = calls.map((call) => new URL(call.url).pathname.split("/").pop());
    expect(paths).toEqual(["byApi", "byOperation", "byProduct", "byGeo", "bySubscription"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReportsByGeo(SCOPE, { filter: "country eq 'US'" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReportsByProduct(SCOPE, { filter: "productId eq 'p'" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listReportsBySubscription(SCOPE, { filter: "timestamp ge datetime'2023-01-01T00:00:00'" })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listReportsByUser(SCOPE, { filter: "userId eq 'u'" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listReportsByApi(SCOPE, { filter: "timestamp ge datetime'2023-01-01T00:00:00'" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and invalid path segments", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/reports/byApi")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.listReportsByApi({ ...SCOPE, serviceName: "../escape" }, { filter: "x" })
    ).toThrow("Invalid path parameter serviceName");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.listReportsByApi(SCOPE, { filter: "x" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((t) => t.operationId)).size).toBe(8);
  });

  test("reports_list_by_api handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ apiId: "a1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, query: { filter: "apiId eq 'a1'" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"apiId\":\"a1\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/byApi`);
  });

  test("reports_list_by_time handler requires the interval field", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_list_by_time", { scope: SCOPE, query: { filter: "x" } });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("reports_list_by_time", { scope: SCOPE, query: { filter: "x", interval: "PT15M" } });
    expect(valid.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("PT15M");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_list_by_user", { scope: { subscriptionId: "" }, query: { filter: "x" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_user", { scope: SCOPE, query: { filter: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
