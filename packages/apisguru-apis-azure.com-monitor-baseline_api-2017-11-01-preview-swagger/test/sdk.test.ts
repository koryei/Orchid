import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MetricBaselineClient,
  SDK_ENDPOINTS,
  createClient,
  type BaselineResponse,
  type FetchLike,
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
  "subscriptions/b368ca2f-e298-46b7-b0ab-012281956afa/resourceGroups/vms/providers/Microsoft.Compute/virtualMachines/vm1";

const baselinePayload: BaselineResponse = {
  id: `/${RESOURCE_URI}/providers/Microsoft.Insights/baseline/PercentageCpu`,
  name: { value: "PercentageCpu" },
  properties: {
    aggregation: "Average",
    baseline: [
      { highThresholds: [90.3453, 91.3453], lowThresholds: [30, 31.1], sensitivity: "Low" },
      { highThresholds: [70.3453, 71.3453], lowThresholds: [50, 51.1], sensitivity: "Medium" },
    ],
    interval: "PT1H",
    timespan: "2017-04-14T02:20:00Z/2017-04-14T04:20:00Z",
    timestamps: ["2017-04-14T02:20:00Z", "2017-04-14T03:20:00Z"],
  },
  type: "Microsoft.Insights/baseline",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/baseline/{metricName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MetricBaselineClient", () => {
  test("getBaseline targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(baselinePayload));
    const client = new MetricBaselineClient({ fetch, token: "secret-token" });
    const result = await client.getBaseline({ resourceUri: RESOURCE_URI, metricName: "PercentageCpu" });
    expect(result).toEqual(baselinePayload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/${RESOURCE_URI}/providers/microsoft.insights/baseline/PercentageCpu`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getBaseline forwards timespan, interval, aggregation, sensitivities and resultType", async () => {
    const { fetch, calls } = mockFetch(() => json(baselinePayload));
    const client = createClient({ fetch });
    await client.getBaseline({
      resourceUri: RESOURCE_URI,
      metricName: "PercentageCpu",
      timespan: "2017-04-14T02:20:00Z/2017-04-14T04:20:00Z",
      interval: "PT1H",
      aggregation: "Average",
      sensitivities: "Low,Medium",
      resultType: "Metadata",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("timespan")).toBe("2017-04-14T02:20:00Z/2017-04-14T04:20:00Z");
    expect(url.searchParams.get("interval")).toBe("PT1H");
    expect(url.searchParams.get("aggregation")).toBe("Average");
    expect(url.searchParams.get("sensitivities")).toBe("Low,Medium");
    expect(url.searchParams.get("resultType")).toBe("Metadata");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(baselinePayload)
    );
    const client = new MetricBaselineClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getBaseline({ resourceUri: RESOURCE_URI, metricName: "PercentageCpu" })
    ).resolves.toEqual(baselinePayload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new MetricBaselineClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getBaseline({ resourceUri: RESOURCE_URI, metricName: "PercentageCpu" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters and cross-origin base URLs", async () => {
    const traversal = new MetricBaselineClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getBaseline({ resourceUri: "subscriptions/../secrets", metricName: "cpu" })
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      traversal.getBaseline({ resourceUri: RESOURCE_URI, metricName: "" })
    ).rejects.toThrow("Missing path parameter: metricName");

    expect(() => new MetricBaselineClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("surfaces malformed JSON responses as ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MetricBaselineClient({ fetch, maxRetries: 0 });
    await expect(
      client.getBaseline({ resourceUri: RESOURCE_URI, metricName: "PercentageCpu" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const client = new MetricBaselineClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.getBaseline({ resourceUri: RESOURCE_URI, metricName: "PercentageCpu" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("metric_baseline_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(baselinePayload));
    const tools = createMcpTools(new MetricBaselineClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metric_baseline_get");
    if (!tool) {
      throw new Error("metric_baseline_get tool missing");
    }
    const result = await tool.handler({
      resourceUri: RESOURCE_URI,
      metricName: "PercentageCpu",
      resultType: "Data",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(baselinePayload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("resultType")).toBe("Data");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new MetricBaselineClient({ fetch }));
    const invalid = await server.callTool("metric_baseline_get", { resourceUri: "", metricName: "cpu" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("metric_baseline_get", {
      resourceUri: RESOURCE_URI,
      metricName: "PercentageCpu",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new MetricBaselineClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("metric_baseline_get");
  });
});
