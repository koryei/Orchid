import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MonitorMetricsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MetricCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const RESOURCE_URI =
  "/subscriptions/df602c9c-7aa0-407d-a6fb-eb20c8bd1192/resourceGroups/andy0802australia/providers/Microsoft.Logic/workflows/andy0803australia";

const METRICS_PAYLOAD: MetricCollection = {
  value: [
    {
      id: `${RESOURCE_URI}/providers/microsoft.insights/metrics/RunsStarted`,
      type: "Microsoft.Insights/metrics",
      name: { value: "RunsStarted", localizedValue: "Runs Started" },
      unit: "Count",
      data: [
        { timeStamp: "2016-11-23T19:14:00Z", total: 1 },
        { timeStamp: "2016-11-23T19:15:00Z" },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/metrics",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Metrics_List");
  });
});

describe("MonitorMetricsClient", () => {
  test("listMetrics targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS_PAYLOAD));
    const client = new MonitorMetricsClient({ fetch, token: "secret-token" });
    const result = await client.listMetrics(RESOURCE_URI);
    expect(result).toEqual(METRICS_PAYLOAD);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/microsoft.insights/metrics`);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listMetrics forwards the $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const filter =
      "(name.value eq 'RunsStarted') and aggregationType eq 'Total' and startTime eq 2016-11-23 and endTime eq 2016-11-24 and timeGrain eq duration'PT1M'";
    await client.listMetrics(RESOURCE_URI, { filter });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe(filter);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(METRICS_PAYLOAD)
    );
    const client = new MonitorMetricsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMetrics(RESOURCE_URI)).resolves.toEqual(METRICS_PAYLOAD);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MonitorMetricsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listMetrics(RESOURCE_URI).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new MonitorMetricsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listMetrics("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MonitorMetricsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listMetrics(RESOURCE_URI)).rejects.toThrow("Malformed JSON response");

    expect(() => new MonitorMetricsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values and empty resource URIs", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new MonitorMetricsClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(injected.listMetrics(RESOURCE_URI)).rejects.toThrow("Invalid CRLF sequence in header value");

    const empty = new MonitorMetricsClient({ fetch });
    await expect(empty.listMetrics("/")).rejects.toThrow("Missing path parameter: resourceUri");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("metrics_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS_PAYLOAD));
    const tools = createMcpTools(new MonitorMetricsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metrics_list");
    if (!tool) {
      throw new Error("metrics_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI, filter: "(name.value eq 'RunsStarted')" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(METRICS_PAYLOAD);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("(name.value eq 'RunsStarted')");
  });

  test("metrics_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "denied" }, 403));
    const server = createMcpServer(new MonitorMetricsClient({ fetch }));
    const invalid = await server.callTool("metrics_list", { resourceUri: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("metrics_list", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new MonitorMetricsClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-monitor-metrics_api-2016-09-01-swagger");
  });
});
