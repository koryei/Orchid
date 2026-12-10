import { describe, expect, test } from "bun:test";
import {
  AnomalyDetectorClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type ChangePointDetectResponse,
  type EntireDetectResponse,
  type FetchLike,
  type LastDetectResponse,
  type Point,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const SERIES: readonly Point[] = [
  { timestamp: "2018-03-01T00:00:00Z", value: 328.0 },
  { timestamp: "2018-03-02T00:00:00Z", value: 328.0 },
  { timestamp: "2018-03-03T00:00:00Z", value: 816.0 },
  { timestamp: "2018-03-04T00:00:00Z", value: 818.0 },
];

const ENTIRE_RESPONSE: EntireDetectResponse = {
  expectedValues: [328.0, 328.0, 816.0, 818.0],
  isAnomaly: [false, false, false, false],
  isNegativeAnomaly: [false, false, false, false],
  isPositiveAnomaly: [false, false, false, false],
  lowerMargins: [16.4, 16.4, 40.8, 40.9],
  upperMargins: [16.4, 16.4, 40.8, 40.9],
  period: 2,
};

const LAST_RESPONSE: LastDetectResponse = {
  expectedValue: 809.23,
  isAnomaly: false,
  isNegativeAnomaly: false,
  isPositiveAnomaly: false,
  lowerMargin: 40.46,
  upperMargin: 40.46,
  period: 12,
  suggestedWindow: 49,
};

const CHANGE_POINT_RESPONSE: ChangePointDetectResponse = {
  confidenceScores: [0.11, 0.01, 0.32],
  isChangePoint: [false, false, true],
  period: 0,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /timeseries/changePoint/detect",
      "POST /timeseries/entire/detect",
      "POST /timeseries/last/detect",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "ChangePointDetect",
      "EntireDetect",
      "LastDetect",
    ]);
  });
});

describe("AnomalyDetectorClient", () => {
  test("entireDetect posts the series and sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTIRE_RESPONSE));
    const client = new AnomalyDetectorClient({ fetch, subscriptionKey: "sub-key" });
    const result = await client.entireDetect({
      series: SERIES,
      granularity: "daily",
      period: 2,
      maxAnomalyRatio: 0.25,
      sensitivity: 90,
    });
    expect(result).toEqual(ENTIRE_RESPONSE);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").origin).toBe("https://azure.local");
    expect(new URL(call?.url ?? "").pathname).toBe("/timeseries/entire/detect");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const body = JSON.parse(call?.body ?? "{}") as Record<string, unknown>;
    expect(body.granularity).toBe("daily");
    expect(body.period).toBe(2);
    expect(body.sensitivity).toBe(90);
    expect((body.series as readonly Point[]).length).toBe(4);
  });

  test("lastDetect targets the last-detect path and honours customInterval", async () => {
    const { fetch, calls } = mockFetch(() => json(LAST_RESPONSE));
    const client = createClient({ fetch });
    const result = await client.lastDetect({
      series: SERIES,
      granularity: "minutely",
      customInterval: 5,
    });
    expect(result.suggestedWindow).toBe(49);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/timeseries/last/detect");
    const body = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(body.customInterval).toBe(5);
  });

  test("changePointDetect sends threshold and stableTrendWindow", async () => {
    const { fetch, calls } = mockFetch(() => json(CHANGE_POINT_RESPONSE));
    const client = new AnomalyDetectorClient({ fetch });
    const result = await client.changePointDetect({
      series: SERIES,
      granularity: "daily",
      threshold: 0.5,
      stableTrendWindow: 5,
    });
    expect(result.isChangePoint).toEqual([false, false, true]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/timeseries/changePoint/detect");
    const body = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(body.threshold).toBe(0.5);
    expect(body.stableTrendWindow).toBe(5);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "BadArgument" }, 429, { "Retry-After": "0" }) : json(ENTIRE_RESPONSE)
    );
    const client = new AnomalyDetectorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.entireDetect({ series: SERIES, granularity: "daily" })).resolves.toEqual(
      ENTIRE_RESPONSE
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "InvalidSeries", message: "bad series" }, 503)
    );
    const client = new AnomalyDetectorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .lastDetect({ series: SERIES, granularity: "daily" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "InvalidSeries", message: "bad series" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadArgument" }, 400));
    const client = new AnomalyDetectorClient({ fetch, maxRetries: 3 });
    await expect(
      client.changePointDetect({ series: SERIES, granularity: "daily" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AnomalyDetectorClient({ fetch, maxRetries: 0 });
    await expect(client.entireDetect({ series: SERIES, granularity: "daily" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("builds same-origin URLs and rejects unsupported protocols", () => {
    const client = new AnomalyDetectorClient({ baseUrl: "https://westus2.example.test/" });
    const url = client.buildUrl("/timeseries/entire/detect", { a: 1, b: undefined, c: "" });
    expect(url.origin).toBe("https://westus2.example.test");
    expect(url.pathname).toBe("/timeseries/entire/detect");
    expect(url.searchParams.get("a")).toBe("1");
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.has("c")).toBe(false);
    const insecure = new AnomalyDetectorClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/timeseries/entire/detect")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ENTIRE_RESPONSE));
    const client = new AnomalyDetectorClient({
      fetch,
      maxRetries: 0,
      subscriptionKey: "a\r\nX-Evil: 1",
    });
    await expect(client.entireDetect({ series: SERIES, granularity: "daily" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AnomalyDetectorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.lastDetect({ series: SERIES, granularity: "daily" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /timeseries/entire/detect",
      "POST /timeseries/last/detect",
      "POST /timeseries/changePoint/detect",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ series: [], granularity: "daily" }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({
          series: [{ timestamp: "2018-03-01T00:00:00Z", value: 1 }],
          granularity: "fortnightly",
        }).success
      ).toBe(false);
    }
  });

  test("entire_detect handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTIRE_RESPONSE));
    const tools = createMcpTools(new AnomalyDetectorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "entire_detect");
    if (!tool) {
      throw new Error("entire_detect tool missing");
    }
    const result = await tool.handler({
      series: [{ timestamp: "2018-03-01T00:00:00Z", value: 328 }],
      granularity: "daily",
      period: 2,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENTIRE_RESPONSE));
    const body = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(body.period).toBe(2);
    expect(body.sensitivity).toBeUndefined();
  });

  test("last_detect validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "RequiredSeries", message: "series is required" }, 400)
    );
    const server = createMcpServer(new AnomalyDetectorClient({ fetch }));
    const invalid = await server.callTool("last_detect", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("last_detect", {
      series: [{ timestamp: "2018-03-01T00:00:00Z", value: 1 }],
      granularity: "daily",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(failure.content[0]?.text).toContain("series is required");
  });

  test("change_point_detect returns the payload, unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(CHANGE_POINT_RESPONSE));
    const server = createMcpServer(new AnomalyDetectorClient({ fetch }));
    const ok = await server.callTool("change_point_detect", {
      series: [{ timestamp: "2018-03-01T00:00:00Z", value: 1 }],
      granularity: "hourly",
      threshold: 0.5,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(CHANGE_POINT_RESPONSE);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
