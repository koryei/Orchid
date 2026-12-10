import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MetricBaselineClient,
  SDK_ENDPOINTS,
  createClient,
  type CalculateBaselineResponse,
  type FetchLike,
  type TimeSeriesInformation,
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
  "subscriptions/b324c52b-4073-4807-93af-e07d289c093e/resourceGroups/test/providers/Microsoft.Storage/storageAccounts/larryshoebox/blobServices/default";

const TIME_SERIES: TimeSeriesInformation = {
  sensitivities: ["Low", "Medium"],
  timestamps: ["2024-01-01T00:00:00Z", "2024-01-01T00:05:00Z"],
  values: [10.5, 20.25],
};

const BASELINE_RESPONSE: CalculateBaselineResponse = {
  type: "Microsoft.Insights/calculatebaseline",
  baseline: [
    { highThresholds: [90.3453, 91.3453], lowThresholds: [30, 31.1], sensitivity: "Low" },
    { highThresholds: [70.3453, 71.3453], lowThresholds: [50, 51.1], sensitivity: "Medium" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /{resourceUri}/providers/microsoft.insights/calculatebaseline",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("MetricBaseline_CalculateBaseline");
  });
});

describe("MetricBaselineClient", () => {
  test("calculateBaseline posts JSON to the management host with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const client = new MetricBaselineClient({ fetch, token: "secret-token" });
    const result = await client.calculateBaseline(RESOURCE_URI, TIME_SERIES);
    expect(result).toEqual(BASELINE_RESPONSE);

    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${RESOURCE_URI}/providers/microsoft.insights/calculatebaseline`);
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(TIME_SERIES);
  });

  test("respects a custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const client = createClient({ fetch, baseUrl: "https://example.test/", apiVersion: "2099-01-01" });
    await client.calculateBaseline(RESOURCE_URI, TIME_SERIES);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BASELINE_RESPONSE)
    );
    const client = new MetricBaselineClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.calculateBaseline(RESOURCE_URI, TIME_SERIES)).resolves.toEqual(BASELINE_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a persisted 503 as ApiError carrying the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new MetricBaselineClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.calculateBaseline(RESOURCE_URI, TIME_SERIES).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, missing path params and cross-origin base URLs", async () => {
    const traversal = new MetricBaselineClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.calculateBaseline("subscriptions/../secrets", TIME_SERIES)
    ).rejects.toThrow("Path traversal segment rejected");

    const missing = new MetricBaselineClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.calculateBaseline("", TIME_SERIES)).rejects.toThrow(
      "Missing path parameter: resourceUri"
    );

    expect(() => new MetricBaselineClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects malformed JSON success payloads and CRLF header injection", async () => {
    const malformed = new MetricBaselineClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.calculateBaseline(RESOURCE_URI, TIME_SERIES)).rejects.toThrow(
      "Malformed JSON response"
    );

    const injected = new MetricBaselineClient({
      fetch: mockFetch(() => json(BASELINE_RESPONSE)).fetch,
      token: "abc\r\nX-Injected: 1",
    });
    await expect(injected.calculateBaseline(RESOURCE_URI, TIME_SERIES)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("calculate baseline handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const tools = createMcpTools(new MetricBaselineClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metric_baseline_calculate_baseline");
    if (!tool) {
      throw new Error("metric_baseline_calculate_baseline tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI, body: TIME_SERIES });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BASELINE_RESPONSE));
    expect(calls[0]?.method).toBe("POST");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "denied" }, 403));
    const server = createMcpServer(new MetricBaselineClient({ fetch }));

    const invalid = await server.callTool("metric_baseline_calculate_baseline", {
      resourceUri: "",
      body: TIME_SERIES,
    });
    expect(invalid.isError).toBe(true);

    const missingValues = await server.callTool("metric_baseline_calculate_baseline", {
      resourceUri: RESOURCE_URI,
      body: { sensitivities: ["Low"] },
    });
    expect(missingValues.isError).toBe(true);

    const failure = await server.callTool("metric_baseline_calculate_baseline", {
      resourceUri: RESOURCE_URI,
      body: TIME_SERIES,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail cleanly and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new MetricBaselineClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("metric_baseline_calculate_baseline");
  });
});
