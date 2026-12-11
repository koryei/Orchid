import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createTokenFetch } from "../src/oauth";
import { startChaosServer, type ChaosServer } from "./support/mock";

const BUDGET = { name: "TestBudget", properties: { amount: 100.65, category: "Cost" } };

let active: ChaosServer | null = null;

function server(): ChaosServer {
  active = startChaosServer();
  return active;
}

afterEach(() => {
  active?.stop();
  active = null;
});

function clientFor(target: ChaosServer, overrides: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: target.url,
    baseDelayMs: 1,
    timeoutMs: 5_000,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 and succeeds with the stateful follow-up response", async () => {
    const target = server();
    target.queue("operations", { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } });
    target.queue("operations", { kind: "json", status: 200, body: { value: [{ name: "read" }] } });
    const client = clientFor(target, { maxRetries: 2 });
    const result = await client.operationsList();
    expect(result.value).toEqual([{ name: "read" }]);
    expect(target.requests).toHaveLength(2);
  });

  test("surfaces the final 429 ApiError with the parsed body once retries are exhausted", async () => {
    const target = server();
    for (let index = 0; index < 3; index += 1) {
      target.queue("operations", { kind: "json", status: 429, body: { error: { code: "TooManyRequests" } } });
    }
    const client = clientFor(target, { maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(target.requests).toHaveLength(3);
  });

  test("honours the Retry-After header delay instead of the base backoff", async () => {
    const target = server();
    target.queue("operations", { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0.1" } });
    target.queue("operations", { kind: "json", status: 200, body: { value: [] } });
    const client = clientFor(target, { maxRetries: 1, baseDelayMs: 1 });
    const started = performance.now();
    await client.operationsList();
    const elapsed = performance.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(90);
    expect(target.requests).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const target = server();
    target.queue("operations", { kind: "json", status: 502, body: { message: "bad gateway" } });
    target.queue("operations", { kind: "json", status: 200, body: { value: [{ name: "ok" }] } });
    const client = clientFor(target, { maxRetries: 2 });
    const result = await client.operationsList();
    expect(result.value).toEqual([{ name: "ok" }]);
    expect(target.requests).toHaveLength(2);
  });

  test("walks through 503 then 504 before succeeding", async () => {
    const target = server();
    target.queue("operations", { kind: "json", status: 503, body: { message: "unavailable" } });
    target.queue("operations", { kind: "json", status: 504, body: { message: "gateway timeout" } });
    target.queue("operations", { kind: "json", status: 200, body: { value: [] } });
    const client = clientFor(target, { maxRetries: 3 });
    await client.operationsList();
    expect(target.requests).toHaveLength(3);
  });

  test("surfaces a 504 ApiError when the outage never clears", async () => {
    const target = server();
    for (let index = 0; index < 3; index += 1) {
      target.queue("operations", { kind: "json", status: 504, body: { message: "timeout" } });
    }
    const client = clientFor(target, { maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(target.requests).toHaveLength(3);
  });

  test("does not retry a non-retryable 500", async () => {
    const target = server();
    target.queue("operations", { kind: "json", status: 500, body: { message: "boom" } });
    const client = clientFor(target, { maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 500");
    expect(target.requests).toHaveLength(1);
  });

  test("uses three attempts by default on a persistent 503", async () => {
    const target = server();
    for (let index = 0; index < 3; index += 1) {
      target.queue("operations", { kind: "json", status: 503, body: {} });
    }
    const client = clientFor(target);
    await expect(client.operationsList()).rejects.toThrow("HTTP 503");
    expect(target.requests).toHaveLength(3);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request through the per-attempt timeout", async () => {
    const target = server();
    target.queue("operations", { kind: "hang", delayMs: 300 });
    const client = clientFor(target, { timeoutMs: 25, maxRetries: 0 });
    const started = performance.now();
    await expect(client.operationsList()).rejects.toThrow("Request failed");
    expect(performance.now() - started).toBeLessThan(250);
  });

  test("aborts a hanging request through the caller signal", async () => {
    const target = server();
    target.queue("operations", { kind: "hang", delayMs: 300 });
    const controller = new AbortController();
    const client = clientFor(target, { maxRetries: 0 });
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow("Request failed");
  });

  test("retries a timeout and then succeeds", async () => {
    const target = server();
    target.queue("operations", { kind: "hang", delayMs: 200 });
    target.queue("operations", { kind: "json", status: 200, body: { value: [{ name: "late" }] } });
    const client = clientFor(target, { timeoutMs: 30, maxRetries: 1 });
    const result = await client.operationsList();
    expect(result.value).toEqual([{ name: "late" }]);
    expect(target.requests).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const target = server();
    target.queue("operations", { kind: "raw", status: 200, body: '{"value": [' });
    const client = clientFor(target, { maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body when an error response is malformed", async () => {
    const target = server();
    target.queue("operations", { kind: "raw", status: 400, body: "<html>bad request</html>" });
    const client = clientFor(target, { maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const target = server();
    target.queue("budgets", { kind: "empty", status: 204 });
    const client = clientFor(target);
    const result = await client.budgetsDelete({ subscriptionId: "sub", budgetName: "b" });
    expect(result).toBeUndefined();
    expect(target.requests[0]?.method).toBe("DELETE");
  });

  test("returns undefined for an empty 200 body", async () => {
    const target = server();
    target.queue("operations", { kind: "empty", status: 200 });
    const client = clientFor(target);
    await expect(client.operationsList()).resolves.toBeUndefined();
  });

  test("fails cleanly when the response stream is truncated", async () => {
    const target = server();
    target.queue("usageDetails", { kind: "truncated", status: 200, prefix: '{"value": [{"name"' });
    const client = clientFor(target, { maxRetries: 0 });
    await expect(client.usageDetailsList({ subscriptionId: "sub" })).rejects.toThrow("Request failed");
  });

  test("retries a truncated stream and recovers", async () => {
    const target = server();
    target.queue("usageDetails", { kind: "truncated", status: 200, prefix: '{"value"' });
    target.queue("usageDetails", { kind: "json", status: 200, body: { value: [{ name: "ok" }] } });
    const client = clientFor(target, { maxRetries: 1 });
    const result = await client.usageDetailsList({ subscriptionId: "sub" });
    expect(result.value).toEqual([{ name: "ok" }]);
  });
});

describe("chaos: stateful routing", () => {
  test("keeps independent state per path under concurrent load", async () => {
    const target = server();
    target.queue("budgets", { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } });
    target.queue("budgets", { kind: "json", status: 200, body: BUDGET });
    target.queue("operations", { kind: "json", status: 200, body: { value: [{ name: "ops" }] } });
    const client = clientFor(target, { maxRetries: 2 });
    const [budget, operations] = await Promise.all([
      client.budgetsGet({ subscriptionId: "sub", budgetName: "TestBudget" }),
      client.operationsList(),
    ]);
    expect(budget.name).toBe("TestBudget");
    expect(operations.value).toEqual([{ name: "ops" }]);
    const budgetCalls = target.requests.filter((request) => request.path.includes("/budgets/"));
    expect(budgetCalls).toHaveLength(2);
  });

  test("retries a network failure thrown by fetch and then succeeds", async () => {
    const target = server();
    let attempts = 0;
    const flaky: FetchLike = async (input, init) => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return globalThis.fetch(input, init);
    };
    const client = new OrchidClient({ baseUrl: target.url, fetch: flaky, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("surfaces a redacted error when every network attempt fails", async () => {
    const token = "chaos-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while using ${token}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: token, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[REDACTED]");
  });
});

describe("chaos: MCP error surfacing", () => {
  test("reports an exhausted 503 as an MCP error result", async () => {
    const target = server();
    for (let index = 0; index < 3; index += 1) {
      target.queue("operations", { kind: "json", status: 503, body: { message: "down" } });
    }
    const mcp = createMcpServer(clientFor(target, { maxRetries: 2 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("reports malformed JSON from the MCP handler without throwing", async () => {
    const target = server();
    target.queue("operations", { kind: "raw", status: 200, body: "[not json" });
    const mcp = createMcpServer(clientFor(target, { maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});
