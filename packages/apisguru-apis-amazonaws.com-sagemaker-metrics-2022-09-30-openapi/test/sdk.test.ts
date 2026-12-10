import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SageMakerMetricsApiError,
  SageMakerMetricsClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://metrics.sagemaker.us-east-1.amazonaws.com";

const METRIC_BATCH = {
  TrialComponentName: "trial-component-1",
  MetricData: [
    { MetricName: "loss", Timestamp: "2024-05-01T12:00:00Z", Value: 0.42, Step: 3 },
    { MetricName: "accuracy", Timestamp: "2024-05-01T12:00:05Z", Value: 0.91 },
  ],
};

describe("SageMakerMetricsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/BatchPutMetrics")).toBe(`${BASE}/BatchPutMetrics`);
    expect(new SageMakerMetricsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://metrics.sagemaker.eu-west-1.amazonaws.com/"
    );
  });

  test("batchPutMetrics PUTs JSON and returns the parsed error list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Errors: [{ Code: "VALIDATION_ERROR", MetricIndex: 1 }] })
    );
    const client = new SageMakerMetricsClient({
      fetch,
      sigv4: { "X-Amz-Security-Token": "token", "X-Amz-Date": "20240501T120000Z" },
    });

    const res = await client.batchPutMetrics(METRIC_BATCH);

    expect(res.Errors?.[0]?.Code).toBe("VALIDATION_ERROR");
    expect(res.Errors?.[0]?.MetricIndex).toBe(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/BatchPutMetrics`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("token");
    expect(call.headers.get("X-Amz-Date")).toBe("20240501T120000Z");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.TrialComponentName).toBe("trial-component-1");
    expect((sent.MetricData as JsonObject[]).length).toBe(2);
  });

  test("batchPutMetrics tolerates an empty success body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new SageMakerMetricsClient({ fetch });

    const res = await client.batchPutMetrics(METRIC_BATCH);

    expect(res).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Errors: [] });
    });
    const client = new SageMakerMetricsClient({ fetch, maxRetries: 2 });

    const res = await client.batchPutMetrics(METRIC_BATCH);

    expect(res.Errors).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SageMakerMetricsApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "internal", __type: "InternalServiceException" }, 480)
    );
    const client = new SageMakerMetricsClient({ fetch });

    let caught: unknown;
    try {
      await client.batchPutMetrics(METRIC_BATCH);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SageMakerMetricsApiError);
    const apiError = caught as SageMakerMetricsApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("internal");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SageMakerMetricsClient({ fetch, maxRetries: 1 });

    await expect(client.batchPutMetrics(METRIC_BATCH)).rejects.toBeInstanceOf(
      SageMakerMetricsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerMetricsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.batchPutMetrics(METRIC_BATCH)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerMetricsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.batchPutMetrics(METRIC_BATCH)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/BatchPutMetrics")).toBe(`${BASE}/BatchPutMetrics`);
  });

  test("appendQuery keeps existing query strings and fragments intact", () => {
    expect(appendQuery("/BatchPutMetrics", { a: undefined })).toBe("/BatchPutMetrics");
    expect(appendQuery("/BatchPutMetrics", { a: "1" })).toBe("/BatchPutMetrics?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single BatchPutMetrics PUT operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("PUT");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/BatchPutMetrics");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BatchPutMetrics");
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const tool = findTool("BatchPutMetrics");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse(METRIC_BATCH).success).toBe(true);
    expect(
      tool?.inputSchema.safeParse({ ...METRIC_BATCH, TrialComponentName: "-bad" }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        TrialComponentName: "t",
        MetricData: [{ MetricName: "m", Timestamp: "not-a-date", Value: 1 }],
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        TrialComponentName: "t",
        MetricData: [{ MetricName: "m", Timestamp: "2024-05-01T12:00:00Z", Value: 1, Step: -1 }],
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        TrialComponentName: "t",
        MetricData: Array.from({ length: 11 }, () => ({
          MetricName: "m",
          Timestamp: "2024-05-01T12:00:00Z",
          Value: 1,
        })),
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: [] }));
    const client = new SageMakerMetricsClient({ fetch });

    const res = await callTool("BatchPutMetrics", METRIC_BATCH, client);

    expect((res as { Errors?: unknown[] }).Errors).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/BatchPutMetrics`);
    expect(call.method).toBe("PUT");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerMetricsClient({ fetch });

    await expect(callTool("BatchPutMetrics", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
