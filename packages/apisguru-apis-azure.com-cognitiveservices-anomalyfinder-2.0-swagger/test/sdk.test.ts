import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Point,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const SERIES: Point[] = [
  { timestamp: "2024-01-01T00:00:00Z", value: 10 },
  { timestamp: "2024-01-02T00:00:00Z", value: 12 },
  { timestamp: "2024-01-03T00:00:00Z", value: 11 },
];

const ENTIRE_RESPONSE = {
  expectedValues: [10, 11.5, 11],
  isAnomaly: [false, true, false],
  isNegativeAnomaly: [false, false, false],
  isPositiveAnomaly: [false, true, false],
  lowerMargins: [1, 1.1, 1],
  upperMargins: [1, 1.2, 1],
  period: 1,
};

const LAST_RESPONSE = {
  expectedValue: 11,
  isAnomaly: false,
  isNegativeAnomaly: false,
  isPositiveAnomaly: false,
  lowerMargin: 1,
  upperMargin: 1,
  period: 1,
  suggestedWindow: 3,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /timeseries/entire/detect",
      "POST /timeseries/last/detect",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("entireDetect posts the series and returns per-point results", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTIRE_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.entireDetect({ granularity: "daily", series: SERIES });
    expect(result).toEqual(ENTIRE_RESPONSE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure.local/anomalyfinder/v2.0/timeseries/entire/detect");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.granularity).toBe("daily");
    expect(sent.series).toHaveLength(3);
    expect(sent.series[1]).toEqual({ timestamp: "2024-01-02T00:00:00Z", value: 12 });
  });

  test("lastDetect sends optional model parameters and the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json(LAST_RESPONSE));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.lastDetect({
      granularity: "minutely",
      series: SERIES,
      customInterval: 5,
      period: 2,
      maxAnomalyRatio: 0.25,
      sensitivity: 90,
    });
    expect(result).toEqual(LAST_RESPONSE);
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent).toEqual({
      granularity: "minutely",
      series: SERIES,
      customInterval: 5,
      period: 2,
      maxAnomalyRatio: 0.25,
      sensitivity: 90,
    });
  });

  test("honours a custom base URL without trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json(LAST_RESPONSE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/anomaly/" });
    await client.lastDetect({ granularity: "hourly", series: SERIES });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/anomaly/timeseries/last/detect");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "BadArgument" }, 429, { "Retry-After": "0" }) : json(LAST_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.lastDetect({ granularity: "daily", series: SERIES })).resolves.toEqual(
      LAST_RESPONSE
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .entireDetect({ granularity: "daily", series: SERIES })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InvalidSeries" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.lastDetect({ granularity: "daily", series: SERIES })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.entireDetect({ granularity: "daily", series: SERIES })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.lastDetect({ granularity: "daily", series: SERIES }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/anomaly" });
    expect(() => client.buildUrl("/timeseries/last/detect")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /timeseries/entire/detect", "POST /timeseries/last/detect"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("entire_detect handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTIRE_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "entire_detect");
    if (!tool) {
      throw new Error("entire_detect tool missing");
    }
    const result = await tool.handler({ granularity: "daily", series: SERIES, period: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(ENTIRE_RESPONSE);
    expect(JSON.parse(calls[0]?.body ?? "{}").period).toBe(1);
  });

  test("last_detect validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "InvalidSeries" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("last_detect", { granularity: "daily", series: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("last_detect", { granularity: "daily", series: SERIES });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
