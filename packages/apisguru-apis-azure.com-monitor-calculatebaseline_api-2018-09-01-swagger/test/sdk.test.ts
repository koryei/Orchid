import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CalculateBaselineClient,
  SDK_ENDPOINTS,
  createClient,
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
  values: [1.5, 2.5, 3.5],
  timestamps: ["2024-01-01T00:00:00Z", "2024-01-01T00:05:00Z", "2024-01-01T00:10:00Z"],
};

const BASELINE_RESPONSE = {
  type: "Microsoft.Insights/calculatebaseline",
  baseline: [
    { sensitivity: "Low", lowThresholds: [30, 31.1], highThresholds: [90.3453, 91.3453] },
    { sensitivity: "Medium", lowThresholds: [50, 51.1], highThresholds: [70.3453, 71.3453] },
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

describe("CalculateBaselineClient", () => {
  test("posts the time series to the management host with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const client = new CalculateBaselineClient({ fetch, token: "secret-token" });
    const result = await client.calculateBaseline(RESOURCE_URI, TIME_SERIES);
    expect(result).toEqual(BASELINE_RESPONSE as never);

    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${RESOURCE_URI}/providers/microsoft.insights/calculatebaseline`);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(TIME_SERIES);
  });

  test("honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const client = createClient({ fetch, baseUrl: "https://example.test/", apiVersion: "2099-01-01" });
    await client.calculateBaseline(RESOURCE_URI, TIME_SERIES);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("encodes each resourceUri segment while keeping the separators", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const client = createClient({ fetch });
    await client.calculateBaseline("subscriptions/sub 1/resourceGroups/rg one", TIME_SERIES);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%20one/providers/microsoft.insights/calculatebaseline"
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BASELINE_RESPONSE)
    );
    const client = new CalculateBaselineClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.calculateBaseline(RESOURCE_URI, TIME_SERIES)).resolves.toEqual(
      BASELINE_RESPONSE as never
    );
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new CalculateBaselineClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.calculateBaseline(RESOURCE_URI, TIME_SERIES).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.calculateBaseline("subscriptions/../secrets", TIME_SERIES)
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.calculateBaseline(RESOURCE_URI, TIME_SERIES)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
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

  test("calculate_baseline handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINE_RESPONSE));
    const tools = createMcpTools(new CalculateBaselineClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metric_baseline_calculate_baseline");
    if (!tool) {
      throw new Error("metric_baseline_calculate_baseline tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI, body: TIME_SERIES });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BASELINE_RESPONSE));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new CalculateBaselineClient({ fetch }));
    const invalid = await server.callTool("metric_baseline_calculate_baseline", {
      resourceUri: "",
      body: TIME_SERIES,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("metric_baseline_calculate_baseline", {
      resourceUri: RESOURCE_URI,
      body: TIME_SERIES,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("rejects unknown tools and lists the full catalogue", async () => {
    const server = createMcpServer(new CalculateBaselineClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("calculatebaseline");
  });
});
