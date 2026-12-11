/**
 * Malformed, truncated and empty body handling plus URL bookkeeping against the
 * local chaos mock.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { CostExplorerApiError, CostExplorerClient } from "../src/client";
import { callTool } from "../src/mcp";
import { jsonScript, startMock, type MockHandle } from "./mock-server";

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

function firstUrl(handle: MockHandle): string {
  return handle.requests[0]?.url ?? "";
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

describe("chaos: malformed and empty responses", () => {
  test("returns the raw text when a 200 body is not JSON", async () => {
    const handle = server([{ status: 200, body: "<html>oops" }]);
    const client = clientFor(handle);

    const res = await client.getCostForecast({ TimePeriod: PERIOD, Metric: "BLENDED_COST", Granularity: "MONTHLY" });

    expect(res as unknown).toBe("<html>oops");
  });

  test("returns an empty object for a 204 no-content response", async () => {
    const handle = server([{ status: 204 }]);
    const client = clientFor(handle);

    const res = await client.tagResource({ ResourceArn: ARN, ResourceTags: [{ Key: "env", Value: "prod" }] });

    expect(res).toEqual({});
    expect(handle.requests).toHaveLength(1);
  });

  test("returns an empty object for a zero-length 200 body", async () => {
    const handle = server([{ status: 200, body: "" }]);
    const client = clientFor(handle);

    const res = await client.untagResource({ ResourceArn: ARN, ResourceTagKeys: ["env"] });

    expect(res).toEqual({});
  });

  test("returns an empty object for a whitespace-only body", async () => {
    const handle = server([{ status: 200, body: "  \n\t " }]);
    const client = clientFor(handle);

    const res = await client.deleteAnomalyMonitor({ MonitorArn: ARN });

    expect(res).toEqual({});
  });

  test("keeps a truncated error body as text instead of throwing a parse error", async () => {
    const handle = server([{ status: 500, body: '{"__type":"InternalError","mess' }]);
    const client = clientFor(handle, { maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getUsageForecast({ TimePeriod: PERIOD, Metric: "USAGE_QUANTITY", Granularity: "DAILY" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CostExplorerApiError);
    const apiError = caught as CostExplorerApiError;
    expect(apiError.status).toBe(500);
    expect(typeof apiError.body).toBe("string");
    expect(apiError.code).toBeUndefined();
  });

  test("strips an error-code prefix from __type", async () => {
    const handle = server([jsonScript({ __type: "com.amazonaws.ce#LimitExceededException" }, 400)]);
    const client = clientFor(handle);

    let caught: unknown;
    try {
      await client.deleteAnomalyMonitor({ MonitorArn: ARN });
    } catch (error) {
      caught = error;
    }

    expect((caught as CostExplorerApiError).code).toBe("LimitExceededException");
  });

  test("leaves code undefined when the error body has no __type", async () => {
    const handle = server([{ status: 400, body: "plain failure" }]);
    const client = clientFor(handle);

    let caught: unknown;
    try {
      await client.deleteAnomalySubscription({ SubscriptionArn: ARN });
    } catch (error) {
      caught = error;
    }

    expect((caught as CostExplorerApiError).code).toBeUndefined();
    expect((caught as CostExplorerApiError).status).toBe(400);
  });

  test("treats a 502 with an HTML body as a retryable text error", async () => {
    const handle = server([
      { status: 502, body: "<html>bad gateway</html>" },
      jsonScript({ Tags: ["team"] }),
    ]);
    const client = clientFor(handle, { maxRetries: 1 });

    const res = await client.getTags({ TimePeriod: PERIOD });

    expect(res.Tags).toEqual(["team"]);
    expect(handle.requests).toHaveLength(2);
  });
});

describe("chaos: request URL bookkeeping", () => {
  test("keeps pagination parameters in the query string", async () => {
    const handle = server([jsonScript({ NextToken: "tok-2" })]);
    const client = clientFor(handle);

    await client.getSavingsPlansCoverage({ TimePeriod: PERIOD, MaxResults: 5, NextToken: "tok-1" });

    const raw = firstUrl(handle);
    expect(raw).toContain("MaxResults=5");
    expect(raw).toContain("NextToken=tok-1");
    expect(raw.indexOf("MaxResults=5")).toBeLessThan(raw.indexOf("NextToken=tok-1"));
  });

  test("omits pagination parameters that were not supplied", async () => {
    const handle = server([jsonScript({})]);
    const client = clientFor(handle);

    await client.listCostCategoryDefinitions();

    const raw = firstUrl(handle);
    expect(raw).not.toContain("MaxResults=");
    expect(raw).not.toContain("NextToken=");
  });

  test("sends every request to the configured mock origin only", async () => {
    const handle = server([jsonScript({}), jsonScript({})]);
    const client = clientFor(handle);

    await client.getTags({ TimePeriod: PERIOD });
    await client.getTags({ TimePeriod: PERIOD });

    for (const request of handle.requests) {
      expect(request.url.startsWith(handle.baseUrl)).toBe(true);
      expect(request.method).toBe("POST");
    }
  });
});
