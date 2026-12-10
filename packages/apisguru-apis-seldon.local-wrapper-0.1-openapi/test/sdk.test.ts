import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SeldonClient,
  createClient,
  type SeldonMessage,
} from "../src/client.js";
import {
  FeedbackJsonInput,
  MCP_TOOLS,
  MessageJsonInput,
  SeldonMessageSchema,
  createSeldonTools,
  findTool,
  type McpTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  body: string | null;
}

const PREDICTION: SeldonMessage = {
  data: {
    names: ["proba"],
    tensor: { shape: [1, 1], values: [0.92] },
  },
  meta: {
    puid: "abc123",
    routing: { router1: 1 },
    requestPath: { classifier: "seldonio/mock_classifier:1.0" },
    metrics: [{ key: "latency", type: "TIMER", value: 12.5 }],
    tags: { mytag: "myvalue" },
  },
  status: { code: 200, info: "ok", reason: "handled", status: "SUCCESS" },
};

const REQUEST: SeldonMessage = {
  data: { names: ["feature1"], tensor: { shape: [1, 1], values: [1] } },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function lastCall(calls: RecordedCall[]): RecordedCall {
  const call = calls[calls.length - 1];
  if (!call) {
    throw new Error("no request was recorded");
  }
  return call;
}

function mockedTool(name: string, calls: RecordedCall[]): McpTool {
  const tool = createSeldonTools({
    fetch: makeFetchInto(calls),
  }).find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool ${name} not found`);
  }
  return tool;
}

function makeFetchInto(calls: RecordedCall[]): typeof globalThis.fetch {
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return jsonResponse(PREDICTION);
  };
  return impl as typeof globalThis.fetch;
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const path of ["/aggregate", "/predict", "/route", "/send-feedback", "/transform-input", "/transform-output"]) {
      expect(keys).toContain(`GET ${path}`);
      expect(keys).toContain(`POST ${path}`);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one-to-one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("predict_post")?.path).toBe("/predict");
  });
});

describe("SeldonClient", () => {
  test("GET /predict sends the message as a JSON query parameter", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.predictGet({ json: REQUEST });

    expect(result.meta?.puid).toBe("abc123");
    const call = lastCall(mock.calls);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe("http://localhost:8002");
    expect(url.pathname).toBe("/predict");
    expect(JSON.parse(url.searchParams.get("json") ?? "{}")).toEqual(REQUEST);
  });

  test("POST /predict sends a url-encoded form body", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.predictPost({ json: REQUEST });

    const call = lastCall(mock.calls);
    expect(call.method).toBe("POST");
    expect(call.contentType).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call.body ?? "");
    expect(JSON.parse(form.get("json") ?? "{}")).toEqual(REQUEST);
  });

  test("custom baseUrl is honoured and paths keep their prefix", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION)]);
    const client = new SeldonClient({ fetch: mock.fetch, baseUrl: "https://seldon.example.test/gateway" });
    await client.transformOutputGet({ json: REQUEST });

    const url = new URL(lastCall(mock.calls).url);
    expect(url.origin).toBe("https://seldon.example.test");
    expect(url.pathname).toBe("/gateway/transform-output");
    expect(url.searchParams.get("json")).toContain("feature1");
  });

  test("every GET endpoint is reachable and returns the parsed message", async () => {
    const mock = makeFetch(Array.from({ length: 6 }, () => jsonResponse(PREDICTION)));
    const client = createClient({ fetch: mock.fetch });
    const results = [
      await client.aggregateGet({ body: { seldonMessages: [REQUEST] } }),
      await client.routeGet({ json: REQUEST }),
      await client.sendFeedbackGet({ json: { request: REQUEST, reward: 1 } }),
      await client.transformInputGet({ json: REQUEST }),
      await client.transformOutputGet({ json: REQUEST }),
      await client.predictGet({ json: REQUEST }),
    ];
    expect(results.length).toBe(6);
    for (const result of results) {
      expect(result.status?.status).toBe("SUCCESS");
    }
    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/aggregate",
      "/route",
      "/send-feedback",
      "/transform-input",
      "/transform-output",
      "/predict",
    ]);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("body")).toContain("seldonMessages");
  });

  test("every POST endpoint is reachable and sends a form body", async () => {
    const mock = makeFetch(Array.from({ length: 6 }, () => jsonResponse(PREDICTION)));
    const client = createClient({ fetch: mock.fetch });
    await client.aggregatePost({ json: { seldonMessages: [REQUEST] } });
    await client.routePost({ json: REQUEST });
    await client.sendFeedbackPost({ json: { request: REQUEST, reward: 1 } });
    await client.transformInputPost({ json: REQUEST });
    await client.transformOutputPost({ json: REQUEST });
    await client.predictPost({ json: REQUEST });

    expect(mock.calls.length).toBe(6);
    for (const call of mock.calls) {
      expect(call.method).toBe("POST");
      expect(call.contentType).toBe("application/x-www-form-urlencoded");
      expect(new URLSearchParams(call.body ?? "").has("json")).toBe(true);
    }
  });

  test("retries a 503 response and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "unavailable" }, 503), jsonResponse(PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.routePost({ json: REQUEST });

    expect(result.meta?.puid).toBe("abc123");
    expect(mock.calls.length).toBe(2);
  });

  test("honours Retry-After on a 429 response", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.predictGet({ json: REQUEST });

    expect(result.status?.code).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.predictGet({ json: REQUEST })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("gives up after exhausting retries on persistent 502", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "bad gateway" }, 502),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.routeGet({ json: REQUEST })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects a non-HTTP base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.predictGet({ json: REQUEST })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });

    await expect(client.predictGet({ json: REQUEST })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });

    await expect(client.predictGet({ json: REQUEST })).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("predict_post handler validates input and issues POST /predict", async () => {
    const calls: RecordedCall[] = [];
    const tool = mockedTool("predict_post", calls);
    const parsed = tool.inputSchema.safeParse({ json: REQUEST });
    expect(parsed.success).toBe(true);

    const result = await tool.handler(parsed.success ? parsed.data : {});
    expect(result.meta?.puid).toBe("abc123");
    expect(lastCall(calls).method).toBe("POST");
    expect(new URLSearchParams(lastCall(calls).body ?? "").get("json")).toContain("feature1");
  });

  test("aggregate_get handler sends the message list as a query parameter", async () => {
    const calls: RecordedCall[] = [];
    const tool = mockedTool("aggregate_get", calls);

    await tool.handler({ body: { seldonMessages: [REQUEST, REQUEST] } });
    const url = new URL(lastCall(calls).url);
    expect(url.pathname).toBe("/aggregate");
    const body = JSON.parse(url.searchParams.get("body") ?? "{}");
    expect(body.seldonMessages.length).toBe(2);
  });

  test("send_feedback_get handler forwards the reward", async () => {
    const calls: RecordedCall[] = [];
    const tool = mockedTool("send_feedback_get", calls);

    await tool.handler({ json: { request: REQUEST, reward: 0.75 } });
    const url = new URL(lastCall(calls).url);
    expect(url.pathname).toBe("/send-feedback");
    expect(JSON.parse(url.searchParams.get("json") ?? "{}").reward).toBe(0.75);
  });

  test("handler rejects input that violates the strict Zod schema", async () => {
    const calls: RecordedCall[] = [];
    const tool = mockedTool("route_post", calls);

    await expect(tool.handler({ json: REQUEST, unexpected: true })).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("SeldonMessageSchema accepts a full message and rejects unknown keys", () => {
    expect(SeldonMessageSchema.safeParse(PREDICTION).success).toBe(true);
    expect(SeldonMessageSchema.safeParse({ ...PREDICTION, extra: 1 }).success).toBe(false);
  });

  test("SeldonMessageSchema enforces enum values for status flags and metric types", () => {
    expect(SeldonMessageSchema.safeParse({ status: { status: "UNKNOWN" } }).success).toBe(false);
    expect(SeldonMessageSchema.safeParse({ meta: { metrics: [{ type: "HISTOGRAM" }] } }).success).toBe(false);
    expect(SeldonMessageSchema.safeParse({ meta: { metrics: [{ type: "GAUGE", value: 1 }] } }).success).toBe(true);
  });

  test("MessageJsonInput and FeedbackJsonInput require their json envelope", () => {
    expect(MessageJsonInput.safeParse({ json: REQUEST }).success).toBe(true);
    expect(MessageJsonInput.safeParse({}).success).toBe(false);
    expect(FeedbackJsonInput.safeParse({ json: { reward: 1 } }).success).toBe(true);
    expect(FeedbackJsonInput.safeParse({ json: { reward: "high" } }).success).toBe(false);
  });
});
