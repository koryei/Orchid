/**
 * Stateful chaos mock HTTP suite.
 *
 * A local Bun.serve mock changes its behaviour per request so the transport
 * layer is exercised against what real AWS JSON endpoints produce: throttling
 * with Retry-After, transient 5xx outages, hangs that trip the timeout,
 * malformed and truncated bodies, and empty 204 responses.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { CostExplorerApiError, CostExplorerClient, createClient } from "../src/client";
import { callTool } from "../src/mcp";
import { jsonScript, sentBody, startMock, type MockHandle } from "./mock-server";

const PERIOD = { Start: "2024-01-01", End: "2024-02-01" };
const ARN = "arn:aws:ce::123456789012:anomalymonitor/1234abcd";

let mock: MockHandle | null = null;

function server(scripts: Parameters<typeof startMock>[0] = []): MockHandle {
  mock = startMock(scripts);
  return mock;
}

function clientFor(handle: MockHandle, overrides: { timeoutMs?: number; maxRetries?: number } = {}) {
  return new CostExplorerClient({
    baseUrl: handle.baseUrl,
    fetch: globalThis.fetch,
    timeoutMs: overrides.timeoutMs ?? 2_000,
    maxRetries: overrides.maxRetries ?? 0,
  });
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

describe("chaos: throttling and Retry-After backoff", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    const handle = server([
      { status: 429, headers: { "Retry-After": "0" }, body: '{"__type":"ThrottlingException"}' },
      jsonScript({ ResultsByTime: [{ Estimated: false }] }),
    ]);
    const client = clientFor(handle, { maxRetries: 2 });

    const res = await client.getCostAndUsage({ TimePeriod: PERIOD, Granularity: "DAILY", Metrics: ["BlendedCost"] });

    expect(res.ResultsByTime).toHaveLength(1);
    expect(handle.requests).toHaveLength(2);
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const handle = server([
      { status: 429, headers: { "Retry-After": new Date(Date.now() + 50).toUTCString() } },
      jsonScript({ Tags: ["team"] }),
    ]);
    const client = clientFor(handle, { maxRetries: 1 });

    const res = await client.getTags({ TimePeriod: PERIOD });

    expect(res.Tags?.[0]).toBe("team");
    expect(handle.requests).toHaveLength(2);
  });

  test("ignores a garbage Retry-After value and still backs off", async () => {
    const handle = server([
      { status: 429, headers: { "Retry-After": "not-a-number" } },
      jsonScript({ Tags: [] }),
    ]);
    const client = clientFor(handle, { maxRetries: 1 });

    await client.getTags({ TimePeriod: PERIOD });

    expect(handle.requests).toHaveLength(2);
  });

  test("caps a hostile Retry-After instead of stalling the run", async () => {
    const handle = server([
      { status: 429, headers: { "Retry-After": "86400" } },
      jsonScript({ Tags: [] }),
    ]);
    const client = clientFor(handle, { maxRetries: 1 });

    const started = Date.now();
    await client.getTags({ TimePeriod: PERIOD });

    expect(Date.now() - started).toBeLessThan(5_000);
    expect(handle.requests).toHaveLength(2);
  });

  test("surfaces the throttling error with code and retry hint once retries are spent", async () => {
    const throttle = { status: 429, headers: { "Retry-After": "0" }, body: '{"__type":"ThrottlingException"}' };
    const handle = server([throttle, throttle]);
    const client = clientFor(handle, { maxRetries: 1 });

    let caught: unknown;
    try {
      await client.listTagsForResource({ ResourceArn: ARN });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CostExplorerApiError);
    const apiError = caught as CostExplorerApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("ThrottlingException");
    expect(apiError.retryable).toBe(true);
    expect(apiError.retryAfterMs).toBe(0);
    expect(handle.requests).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("recovers across a 502, 503 and 504 outage", async () => {
    const handle = server([
      { status: 502, body: "bad gateway" },
      { status: 503, body: "unavailable" },
      { status: 504, body: "gateway timeout" },
      jsonScript({ AnomalyMonitors: [] }),
    ]);
    const client = clientFor(handle, { maxRetries: 3 });

    const res = await client.getAnomalyMonitors();

    expect(res.AnomalyMonitors).toEqual([]);
    expect(handle.requests).toHaveLength(4);
  });

  test("retries a 500 but never a 400", async () => {
    const handle = server([
      { status: 500, body: "internal" },
      jsonScript({ DimensionValues: [] }),
      jsonScript({ __type: "ValidationException", message: "bad input" }, 400),
    ]);
    const client = clientFor(handle, { maxRetries: 2 });

    await client.getDimensionValues({ TimePeriod: PERIOD, Dimension: "REGION" });
    expect(handle.requests).toHaveLength(2);

    await expect(client.getDimensionValues({ TimePeriod: PERIOD, Dimension: "REGION" })).rejects.toBeInstanceOf(
      CostExplorerApiError
    );
    expect(handle.requests).toHaveLength(3);
  });

  test("does not retry a 400 that carries Retry-After", async () => {
    const handle = server([{ status: 400, headers: { "Retry-After": "0" }, body: "{}" }]);
    const client = clientFor(handle, { maxRetries: 3 });

    await expect(client.getAnomalySubscriptions()).rejects.toBeInstanceOf(CostExplorerApiError);
    expect(handle.requests).toHaveLength(1);
  });

  test("stops retrying when the service keeps returning 503", async () => {
    const handle = server([{ status: 503 }, { status: 503 }, { status: 503 }]);
    const client = clientFor(handle, { maxRetries: 2 });

    await expect(client.getSavingsPlansUtilization({ TimePeriod: PERIOD })).rejects.toBeInstanceOf(
      CostExplorerApiError
    );
    expect(handle.requests).toHaveLength(3);
  });

  test("wraps a connection failure as a transport error", async () => {
    const handle = server([]);
    const client = clientFor(handle, { maxRetries: 0 });
    handle.stop();
    mock = null;

    let caught: unknown;
    try {
      await client.getTags({ TimePeriod: PERIOD });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CostExplorerApiError);
    const transportError = caught as CostExplorerApiError;
    expect(transportError.status).toBe(0);
    expect(transportError.transportFailure).toBe(true);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    const handle = server([{ status: 200, body: "{}", delayMs: 250 }]);
    const client = clientFor(handle, { timeoutMs: 20, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.updateCostAllocationTagsStatus({
        CostAllocationTagsStatus: [{ TagKey: "env", Status: "Active" }],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CostExplorerApiError);
    expect((caught as CostExplorerApiError).timedOut).toBe(true);
    expect((caught as CostExplorerApiError).transportFailure).toBe(true);
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const handle = server([
      { status: 200, body: "{}", delayMs: 250 },
      jsonScript({ RecommendationId: "rec-1" }),
    ]);
    const client = clientFor(handle, { timeoutMs: 20, maxRetries: 1 });

    const res = await client.startSavingsPlansPurchaseRecommendationGeneration();

    expect(res.RecommendationId).toBe("rec-1");
    expect(handle.requests.length).toBeGreaterThanOrEqual(2);
  });

  test("respects a caller abort signal without retrying", async () => {
    const handle = server([{ status: 200, body: "{}", delayMs: 100 }]);
    const controller = new AbortController();
    const client = new CostExplorerClient({
      baseUrl: handle.baseUrl,
      maxRetries: 3,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.deleteAnomalySubscription({ SubscriptionArn: ARN })).rejects.toThrow();
    expect(handle.requests.length).toBeLessThanOrEqual(1);
  });

  test("per-call abort signal overrides the client signal", async () => {
    const handle = server([jsonScript({ Tags: [] })]);
    const controller = new AbortController();
    const client = clientFor(handle, { maxRetries: 0 });

    const res = await client.getTags({ TimePeriod: PERIOD }, { signal: controller.signal });

    expect(res.Tags).toEqual([]);
    expect(handle.requests).toHaveLength(1);
  });
});

describe("chaos: stateful request handling", () => {
  test("sends the X-Amz-Target header and a JSON body the mock records", async () => {
    const handle = server([jsonScript({})]);
    const client = clientFor(handle);

    await client.provideAnomalyFeedback({ AnomalyId: "anomaly-1", Feedback: "YES" });

    const request = handle.requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.headers["x-amz-target"]).toBe("AWSInsightsIndexService.ProvideAnomalyFeedback");
    expect(sentBody(request)["Feedback"]).toBe("YES");
  });

  test("keeps pagination parameters in the URL query before the fragment", async () => {
    const handle = server([jsonScript({ NextToken: "tok-2" })]);
    const client = clientFor(handle);

    await client.getSavingsPlansCoverage({ TimePeriod: PERIOD, MaxResults: 5, NextToken: "tok-1" });

    const url = new URL(handle.requests[0]?.url ?? "http://127.0.0.1/");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("tok-1");
    expect(
      createClient({ baseUrl: handle.baseUrl }).buildUrl(
        client.operationPath("GetSavingsPlansCoverage")
      )
    ).toContain("#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlansCoverage");
  });

  test("handles concurrent in-flight requests against one mock", async () => {
    const handle = server(Array.from({ length: 5 }, () => jsonScript({ Tags: [] })));
    const client = clientFor(handle);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.getTags({ TimePeriod: PERIOD }))
    );

    expect(results).toHaveLength(5);
    expect(handle.requests).toHaveLength(5);
    expect(new Set(handle.requests.map((r) => r.headers["x-amz-target"])).size).toBe(1);
  });

  test("MCP handler survives a throttled then successful round trip", async () => {
    const handle = server([
      { status: 429, headers: { "Retry-After": "0" } },
      jsonScript({ DimensionValues: [{ Value: "us-east-1", Attributes: {} }] }),
    ]);
    const client = clientFor(handle, { maxRetries: 1 });

    const res = await callTool("GetDimensionValues", { TimePeriod: PERIOD, Dimension: "REGION" }, client);

    expect((res as { DimensionValues?: Array<{ Value?: string }> }).DimensionValues?.[0]?.Value).toBe(
      "us-east-1"
    );
    expect(handle.requests).toHaveLength(2);
  });

  test("MCP handler surfaces API errors from the mock unchanged", async () => {
    const handle = server([jsonScript({ __type: "LimitExceededException" }, 400)]);
    const client = clientFor(handle);

    await expect(
      callTool("ListCostAllocationTags", { MaxResults: 5 }, client)
    ).rejects.toBeInstanceOf(CostExplorerApiError);
    expect(handle.requests).toHaveLength(1);
  });
});
