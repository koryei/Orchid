import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

const SCOPE = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(8);
    for (const key of keys) {
      expect(key.startsWith("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/")).toBe(true);
    }
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Reports_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("reportsListByApi builds the URL with path, filter and api-version", async () => {
    const payload = { value: [{ name: "api-1", callCountSuccess: 7 }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const result = await client.reportsListByApi({ filter: "timestamp ge datetime'2021-01-01'" });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/reports/byApi"
    );
    expect(url.searchParams.get("$filter")).toBe("timestamp ge datetime'2021-01-01'");
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
  });

  test("reportsListByTime forwards interval, top, skip and orderBy", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, scope: SCOPE });
    await client.reportsListByTime({
      filter: "timestamp ge datetime'2021-01-01'",
      interval: "PT15M",
      top: 10,
      skip: 5,
      orderBy: "callCountSuccess desc",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/reports/byTime")).toBe(true);
    expect(url.searchParams.get("interval")).toBe("PT15M");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("callCountSuccess desc");
  });

  test("reportsListByRequest returns request report records", async () => {
    const payload = { value: [{ method: "GET", responseCode: 200 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const result = await client.reportsListByRequest({ filter: "apiId eq 'a'" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/reports/byRequest")).toBe(true);
  });

  test("sends the bearer token and per-call path scope overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "tok-1", scope: SCOPE });
    await client.reportsListByGeo({
      filter: "country eq 'NL'",
      subscriptionId: "other-sub",
      resourceGroupName: "other-rg",
      serviceName: "other-svc",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/other-sub/resourceGroups/other-rg/");
    expect(url.pathname).toContain("/service/other-svc/reports/byGeo");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [{ name: "ok" }] })
    );
    const client = new OrchidClient({ fetch, scope: SCOPE, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.reportsListByUser({ filter: "userId eq 'u'" });
    expect(result.value?.[0]?.name).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, scope: SCOPE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.reportsListByProduct({ filter: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, scope: SCOPE, maxRetries: 3 });
    await expect(client.reportsListBySubscription({ filter: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, scope: SCOPE, maxRetries: 0 });
    await expect(client.reportsListByOperation({ filter: "x" })).rejects.toThrow("Malformed JSON response");
  });

  test("requires the filter and scope parameters", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.reportsListByApi({ filter: "x" })).rejects.toThrow(
      "Missing required parameter: subscriptionId"
    );
    const scoped = new OrchidClient({ fetch, scope: SCOPE });
    await expect(
      scoped.reportsListByApi({ filter: "" })
    ).rejects.toThrow("Missing required parameter: $filter");
  });

  test("blocks path traversal in path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ scope: { ...SCOPE, subscriptionId: "../etc" } });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../etc" })
    ).toThrow("Unsafe path parameter");
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/reports/byApi", {})).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_list_by_geo handler executes the SDK call", async () => {
    const payload = { value: [{ country: "NL", callCountSuccess: 3 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch, scope: SCOPE }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_geo");
    if (!tool) {
      throw new Error("reports_list_by_geo tool missing");
    }
    const result = await tool.handler({ filter: "country eq 'NL'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/reports/byGeo")).toBe(true);
  });

  test("reports_list_by_time validates interval and passes it to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, scope: SCOPE }));
    const invalid = await server.callTool("reports_list_by_time", { filter: "x" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("reports_list_by_time", { filter: "x", interval: "PT30M" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("PT30M");
  });

  test("handlers report HTTP failures as tool errors and reject unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, scope: SCOPE }));
    const failure = await server.callTool("reports_list_by_api", { filter: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
