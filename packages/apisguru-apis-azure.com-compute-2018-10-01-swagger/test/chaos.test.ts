/**
 * Stateful chaos mock HTTP tests: rate limits, transient outages, timeouts,
 * malformed payloads, empty responses and per-request state changes.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, retryDelay } from "../src/client";
import { createMcpTools } from "../src/mcp";
import {
  type ChaosServer,
  empty,
  hang,
  malformed,
  ok,
  rateLimited,
  startChaosServer,
  transient,
} from "./helpers/mock-server";

const OPS = "/providers/Microsoft.Compute/operations";
const VM_LIST = { value: [{ name: "vm1", location: "eastus" }] };

let server: ChaosServer | null = null;

function mock(script = [] as Parameters<typeof startChaosServer>[0]): ChaosServer {
  server = startChaosServer(script);
  return server;
}

function clientFor(target: ChaosServer, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: target.baseUrl,
    maxRetries: 2,
    baseDelayMs: 1,
    maxDelayMs: 20,
    ...extra,
  });
}

afterEach(() => {
  server?.stop();
  server = null;
});

describe("429 rate limiting", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    const target = mock([rateLimited("0"), ok(VM_LIST)]);
    const result = await clientFor(target).requestOperation("GET", OPS);
    expect(result).toEqual(VM_LIST);
    expect(target.hits).toHaveLength(2);
  });

  test("caps a large Retry-After at maxDelayMs instead of sleeping", async () => {
    const target = mock([rateLimited("3600"), ok(VM_LIST)]);
    const started = Date.now();
    await clientFor(target).requestOperation("GET", OPS);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(target.hits).toHaveLength(2);
  });

  test("repeated 429 responses exhaust retries with an ApiError", async () => {
    const target = mock([rateLimited("0"), rateLimited("0"), rateLimited("0")]);
    const error = await clientFor(target)
      .requestOperation("GET", OPS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "slow down" });
    }
    expect(target.hits).toHaveLength(3);
  });

  test("parses Retry-After HTTP dates and falls back to linear backoff", () => {
    const future = new Date(Date.now() + 5000).toUTCString();
    expect(retryDelay(future, 0, 10, 2000)).toBeGreaterThan(0);
    expect(retryDelay(future, 0, 10, 2000)).toBeLessThanOrEqual(2000);
    expect(retryDelay("2", 0, 10, 2000)).toBe(2000);
    expect(retryDelay("0", 0, 10, 2000)).toBe(0);
    expect(retryDelay(null, 2, 10, 2000)).toBe(30);
    expect(retryDelay("garbage", 1, 10, 2000)).toBe(20);
  });
});

describe("transient outages", () => {
  for (const status of [502, 503, 504] as const) {
    test(`retries ${status} once and recovers`, async () => {
      const target = mock([transient(status), ok(VM_LIST)]);
      const result = await clientFor(target).requestOperation("GET", OPS);
      expect(result).toEqual(VM_LIST);
      expect(target.hits).toHaveLength(2);
    });
  }

  test("gives up after maxRetries on a persistent 503 with a text body", async () => {
    const target = mock([
      { status: 503, body: "upstream down" },
      { status: 503, body: "upstream down" },
    ]);
    const error = await clientFor(target, { maxRetries: 1 })
      .requestOperation("GET", OPS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("upstream down");
    }
    expect(target.hits).toHaveLength(2);
  });

  test("does not retry a 500 client-side server error", async () => {
    const target = mock([{ status: 500, body: "{\"error\":true}" }]);
    await expect(clientFor(target).requestOperation("GET", OPS)).rejects.toThrow("HTTP 500");
    expect(target.hits).toHaveLength(1);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging request per-attempt timeout and then succeeds", async () => {
    const target = mock([hang(400), ok(VM_LIST)]);
    const client = clientFor(target, { timeoutMs: 40, maxRetries: 1 });
    const result = await client.requestOperation("GET", OPS);
    expect(result).toEqual(VM_LIST);
    expect(target.hits).toHaveLength(2);
  });

  test("propagates the abort error when retries are disabled", async () => {
    const target = mock([hang(400)]);
    const error = await clientFor(target, { timeoutMs: 30, maxRetries: 0 })
      .requestOperation("GET", OPS)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    expect(target.hits).toHaveLength(1);
  });

  test("an already-aborted caller signal short-circuits without a request", async () => {
    const target = mock([ok(VM_LIST)]);
    const controller = new AbortController();
    controller.abort();
    await expect(
      clientFor(target).requestOperation("GET", OPS, {}, { signal: controller.signal })
    ).rejects.toThrow("Request aborted by caller");
    expect(target.hits).toHaveLength(0);
  });
});

describe("payload edge cases", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const target = mock([malformed()]);
    await expect(clientFor(target).requestOperation("GET", OPS)).rejects.toThrow("Malformed JSON response");
    expect(target.hits).toHaveLength(1);
  });

  test("keeps the raw text body when an error response is malformed", async () => {
    const target = mock([{ status: 400, body: "<html>bad</html>" }]);
    const error = await clientFor(target)
      .requestOperation("GET", OPS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const target = mock([empty()]);
    const result = await clientFor(target).requestOperation("DELETE", OPS);
    expect(result).toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    const target = mock([{ status: 200 }]);
    const result = await clientFor(target).requestOperation("GET", OPS);
    expect(result).toBeUndefined();
  });

  test("forwards JSON bodies and content type through the mock", async () => {
    const target = mock([ok({ name: "vm1" }, 201)]);
    await clientFor(target).requestOperation("PUT", OPS, {}, { body: { location: "eastus" } });
    expect(target.hits[0]?.method).toBe("PUT");
    expect(target.hits[0]?.contentType).toBe("application/json");
    expect(target.hits[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("preserves query parameters and api-version across retries", async () => {
    const target = mock([transient(503), ok(VM_LIST)]);
    await clientFor(target).requestOperation("GET", OPS, {}, { query: { $top: 5, $filter: "name eq 'a'" } });
    for (const hit of target.hits) {
      const url = new URL(hit.url);
      expect(url.searchParams.get("api-version")).toBe("2018-10-01");
      expect(url.searchParams.get("$top")).toBe("5");
      expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    }
  });

  test("state changes per request: distinct payloads on consecutive calls", async () => {
    const target = mock([ok({ value: [1] }), ok({ value: [2] }), ok({ value: [3] })]);
    const client = clientFor(target);
    const first = await client.requestOperation("GET", OPS);
    const second = await client.requestOperation("GET", OPS);
    const third = await client.requestOperation("GET", OPS);
    expect(first).toEqual({ value: [1] });
    expect(second).toEqual({ value: [2] });
    expect(third).toEqual({ value: [3] });
    expect(target.hits).toHaveLength(3);
  });
});

describe("MCP tools under chaos", () => {
  test("tool handler surfaces a 503 exhaustion as an error result", async () => {
    const target = mock([transient(503), transient(503), transient(503)]);
    const tools = createMcpTools(clientFor(target, { maxRetries: 1 }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_ListAll");
    if (!tool) {
      throw new Error("VirtualMachines_ListAll tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("tool handler retries a 429 and returns the payload", async () => {
    const target = mock([rateLimited("0"), ok(VM_LIST)]);
    const tools = createMcpTools(clientFor(target));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_ListAll");
    if (!tool) {
      throw new Error("VirtualMachines_ListAll tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VM_LIST));
    expect(target.hits).toHaveLength(2);
  });
});
