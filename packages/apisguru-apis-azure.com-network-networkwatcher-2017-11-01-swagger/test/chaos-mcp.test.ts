/**
 * Chaos tests at the MCP boundary and for the retry policy primitives: a
 * flaky upstream must surface as an `isError` tool result (never a thrown
 * exception), and the backoff/Retry-After helpers must behave deterministically.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { backoffDelay, isRetryableStatus, parseRetryAfter, sleepWithSignal } from "../src/retry";
import { createResilientFetch } from "../src/secure";
import { delay, json, startMock, type MockHandle } from "./mock-server";

const PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" };

let handle: MockHandle | undefined;

afterEach(() => {
  handle?.stop();
  handle = undefined;
});

describe("chaos: MCP tool boundary under a flaky upstream", () => {
  test("a 503 storm becomes an isError result after retries", async () => {
    handle = startMock(() => json({ code: "Unavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ baseUrl: handle.baseUrl, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("network_watchers_get", PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(handle.requests).toHaveLength(2);
  });

  test("a 429 with Retry-After is retried transparently inside the tool", async () => {
    handle = startMock((request) =>
      request.index === 0 ? json({}, 429, { "Retry-After": "0" }) : json({ name: "nw1" })
    );
    const tools = createMcpTools(new OrchidClient({ baseUrl: handle.baseUrl, maxRetries: 2, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "nw1" }));
    expect(handle.requests).toHaveLength(2);
  });

  test("malformed JSON from upstream is reported, not thrown", async () => {
    handle = startMock(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ baseUrl: handle.baseUrl, maxRetries: 0 }));
    const result = await server.callTool("network_watchers_list_all", { subscriptionId: "subid" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("an empty 204 delete renders as the null text block", async () => {
    handle = startMock(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ baseUrl: handle.baseUrl }));
    const result = await server.callTool("network_watchers_delete", PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("invalid input is rejected before any request is sent", async () => {
    handle = startMock(() => json({}));
    const server = createMcpServer(new OrchidClient({ baseUrl: handle.baseUrl }));
    const result = await server.callTool("network_watchers_get", { subscriptionId: "" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(handle.requests).toHaveLength(0);
  });
});

describe("retry policy primitives", () => {
  test("classifies retryable statuses", () => {
    for (const status of [408, 429, 500, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
    for (const status of [200, 204, 301, 400, 401, 404, 409, 422]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });

  test("parses delta-seconds and HTTP-date Retry-After", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:01 GMT", now)).toBe(1_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:01 GMT", now + 5_000)).toBe(0);
    expect(parseRetryAfter("999999")).toBe(2_000);
    expect(parseRetryAfter("later")).toBeUndefined();
    expect(parseRetryAfter("")).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
  });

  test("backoff grows exponentially with full jitter and a ceiling", () => {
    expect(backoffDelay(0, 100, () => 0)).toBe(0);
    expect(backoffDelay(0, 100, () => 0.5)).toBe(50);
    expect(backoffDelay(1, 100, () => 0.5)).toBe(100);
    expect(backoffDelay(3, 100, () => 0.5)).toBe(400);
    expect(backoffDelay(20, 100, () => 0.999)).toBeLessThan(2_000);
  });

  test("sleepWithSignal resolves, and rejects on abort or a pre-aborted signal", async () => {
    await sleepWithSignal(1);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    await expect(sleepWithSignal(500, controller.signal)).rejects.toThrow("Request aborted");
    const already = new AbortController();
    already.abort();
    await expect(sleepWithSignal(500, already.signal)).rejects.toThrow("Request aborted");
  });
});

describe("resilient transport", () => {
  test("retries 502/503 then returns the healthy response", async () => {
    let calls = 0;
    const fetcher = createResilientFetch(
      async () => {
        calls += 1;
        return calls < 3 ? json({ code: 502 }, 502) : json({ ok: true });
      },
      { maxAttempts: 5, baseDelayMs: 1, random: () => 0 }
    );
    const response = await fetcher("http://127.0.0.1/x");
    expect(response.status).toBe(200);
    expect(calls).toBe(3);
  });

  test("honours Retry-After and gives up after maxAttempts", async () => {
    let calls = 0;
    const fetcher = createResilientFetch(
      async () => {
        calls += 1;
        return json({}, 429, { "Retry-After": "0" });
      },
      { maxAttempts: 3, baseDelayMs: 1 }
    );
    const response = await fetcher("http://127.0.0.1/x");
    expect(response.status).toBe(429);
    expect(calls).toBe(3);
  });

  test("times out a hanging attempt and retries it", async () => {
    let calls = 0;
    const fetcher = createResilientFetch(
      async (_input, init) => {
        calls += 1;
        if (calls === 1) {
          await delay(300);
          if (init?.signal?.aborted === true) {
            throw new Error("aborted");
          }
        }
        return json({ ok: true });
      },
      { maxAttempts: 3, baseDelayMs: 1, timeoutMs: 40 }
    );
    const response = await fetcher("http://127.0.0.1/x");
    expect(response.status).toBe(200);
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  test("stops retrying as soon as the caller aborts", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetcher = createResilientFetch(
      async () => {
        calls += 1;
        return json({}, 503, { "Retry-After": "1" });
      },
      { maxAttempts: 5, baseDelayMs: 1 }
    );
    setTimeout(() => controller.abort(), 30);
    const request = fetcher("http://127.0.0.1/x", { signal: controller.signal });
    await expect(request).rejects.toThrow("Request aborted");
    expect(calls).toBe(1);
  });
});
