import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ReportConfigDefinition } from "../src/client";
import { startChaosServer, type ChaosServer } from "./support/chaos-server";

const REPORT_BODY: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: { granularity: "Daily", grouping: [{ type: "Dimension", name: "ResourceGroup" }] },
};

const QUERY_PAYLOAD = {
  value: [{ name: "q1", properties: { columns: [{ name: "PreTaxCost", type: "Number" }], rows: [[1.5]] } }],
};

function client(server: ChaosServer, overrides: { maxRetries?: number; timeoutMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    accessToken: "chaos-token",
    maxRetries: overrides.maxRetries ?? 3,
    baseDelayMs: 1,
    timeoutMs: overrides.timeoutMs ?? 2_000,
  });
}

describe("chaos: stateful mock HTTP", () => {
  let server: ChaosServer;

  beforeAll(() => {
    server = startChaosServer();
  });

  afterAll(() => {
    server.stop();
  });

  test("429 with Retry-After backs off and then succeeds", async () => {
    server.script([
      { kind: "json", status: 429, body: { message: "throttled" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: QUERY_PAYLOAD },
    ]);
    const before = server.requests.length;
    const result = await client(server).queryUsageBySubscription({ subscriptionId: "s1", body: REPORT_BODY });
    expect(result).toEqual(QUERY_PAYLOAD);
    expect(server.requests.length - before).toBe(2);
  });

  test("429 retries exhaust and surface ApiError with status 429", async () => {
    server.script([
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
    ]);
    const before = server.requests.length;
    const error = await client(server, { maxRetries: 1 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.requests.length - before).toBe(2);
  });

  test("502 transient outage is retried", async () => {
    server.script([
      { kind: "json", status: 502, body: { error: "bad gateway" } },
      { kind: "json", status: 200, body: QUERY_PAYLOAD },
    ]);
    const before = server.requests.length;
    const result = await client(server).queryUsageByManagementGroup({
      managementGroupId: "mg",
      body: REPORT_BODY,
    });
    expect(result).toEqual(QUERY_PAYLOAD);
    expect(server.requests.length - before).toBe(2);
  });

  test("503 and 504 are retried in the same call", async () => {
    server.script([
      { kind: "json", status: 503, body: { error: "unavailable" } },
      { kind: "json", status: 504, body: { error: "gateway timeout" } },
      { kind: "json", status: 200, body: QUERY_PAYLOAD },
    ]);
    const before = server.requests.length;
    const result = await client(server).forecastUsageByDepartment({
      billingAccountId: "b1",
      departmentId: "d1",
      body: REPORT_BODY,
    });
    expect(result).toEqual(QUERY_PAYLOAD);
    expect(server.requests.length - before).toBe(3);
  });

  test("a hanging response is aborted by the per-attempt timeout", async () => {
    server.script([{ kind: "hang", ms: 250 }]);
    const error = await client(server, { timeoutMs: 25, maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error instanceof Error ? error.message : "").toLowerCase()).toContain("abort");
  });

  test("a caller AbortSignal cancels an in-flight request", async () => {
    server.script([{ kind: "hang", ms: 250 }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const error = await client(server, { maxRetries: 0 })
      .operationsList({}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    server.script([{ kind: "raw", status: 200, text: '{"value": [' }]);
    await expect(
      client(server, { maxRetries: 0 }).queryUsageBySubscription({ subscriptionId: "s", body: REPORT_BODY })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text as the body", async () => {
    server.script([{ kind: "raw", status: 400, text: "<html>bad request</html>" }]);
    const error = await client(server, { maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    server.script([{ kind: "empty", status: 204 }]);
    const result = await client(server, { maxRetries: 0 }).operationsList();
    expect(result).toBeUndefined();
  });

  test("the mock is stateful: each request consumes the next scripted step", async () => {
    server.script([
      { kind: "json", status: 200, body: { value: [{ name: "first" }] } },
      { kind: "json", status: 200, body: { value: [{ name: "second" }] } },
    ]);
    const sdk = client(server, { maxRetries: 0 });
    const first = await sdk.operationsList();
    const second = await sdk.operationsList();
    expect(JSON.stringify(first)).toContain("first");
    expect(JSON.stringify(second)).toContain("second");
  });

  test("the request carries the bearer token and the encoded path", async () => {
    server.script([{ kind: "json", status: 200, body: { value: [] } }]);
    const before = server.requests.length;
    await client(server, { maxRetries: 0 }).dimensionsListBySubscription({ subscriptionId: "sub-1", top: 3 });
    const last = server.requests[before];
    expect(last?.authorization).toBe("Bearer chaos-token");
    expect(last?.path).toBe("/subscriptions/sub-1/providers/Microsoft.CostManagement/dimensions");
  });
});
