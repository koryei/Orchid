import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/reports";

const SPEC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const REPORT_OPERATIONS = [
  "byApi",
  "byUser",
  "byOperation",
  "byProduct",
  "byGeo",
  "bySubscription",
  "byTime",
  "byRequest",
] as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(
      REPORT_OPERATIONS.map((op) => `GET ${SPEC_PATH}/${op}`)
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Reports_"))).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(8);
  });
});

describe("OrchidClient", () => {
  test("reportsByApi builds the ARM path with defaults and query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ apiId: "a" }], count: 1 }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    const result = await client.reportsByApi({ filter: "timestamp ge datetime'2021-01-01'", top: 10, skip: 5 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/byApi`);
    expect(url.searchParams.get("$filter")).toBe("timestamp ge datetime'2021-01-01'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("per-call path params override client defaults and are URL encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.reportsByUser({
      subscriptionId: "sub 2",
      resourceGroupName: "rg/2",
      serviceName: "apim-2",
      filter: "userId eq 'u'",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub%202/resourceGroups/rg%2F2/providers/Microsoft.ApiManagement/service/apim-2/reports/byUser"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("$filter")).toBe("userId eq 'u'");
  });

  test("reportsByTime sends the required interval parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ interval: "PT15M" }] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    await client.reportsByTime({ filter: "timestamp ge datetime'2021-01-01'", interval: "PT15M", orderby: "timestamp" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/byTime`);
    expect(url.searchParams.get("interval")).toBe("PT15M");
    expect(url.searchParams.get("$orderby")).toBe("timestamp");
  });

  test("every reports method targets its own operation path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    const filter = "timestamp ge datetime'2021-01-01'";
    await client.reportsByApi({ filter });
    await client.reportsByUser({ filter });
    await client.reportsByOperation({ filter });
    await client.reportsByProduct({ filter });
    await client.reportsByGeo({ filter });
    await client.reportsBySubscription({ filter });
    await client.reportsByTime({ filter, interval: "PT15M" });
    await client.reportsByRequest({ filter });
    expect(calls.map((c) => new URL(c.url).pathname.replace(SERVICE_PATH, ""))).toEqual(
      REPORT_OPERATIONS.map((op) => `/${op}`)
    );
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.reportsByApi({ filter: "x" })).rejects.toThrow("Missing path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [{ ok: true }] })
    );
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    await expect(client.reportsByGeo({ filter: "x" })).resolves.toEqual({ value: [{ ok: true }] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    const error = await client.reportsBySubscription({ filter: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({
      fetch,
      maxRetries: 3,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    await expect(client.reportsByRequest({ filter: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    await expect(client.reportsByProduct({ filter: "x" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    await expect(client.reportsByOperation({ filter: "x" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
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
    const { fetch, calls } = mockFetch(() => json({ value: [{ apiId: "a" }] }));
    const tools = createMcpTools(
      new OrchidClient({
        fetch,
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      })
    );
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler({ filter: "x" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"apiId":"a"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/byApi`);
  });

  test("reports_list_by_time requires the interval field", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      })
    );
    const invalid = await server.callTool("reports_list_by_time", { filter: "x" });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("reports_list_by_time", { filter: "x", interval: "PT15M" });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe('{"value":[]}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      })
    );
    const invalid = await server.callTool("reports_list_by_user", { filter: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_user", { filter: "x" });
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
