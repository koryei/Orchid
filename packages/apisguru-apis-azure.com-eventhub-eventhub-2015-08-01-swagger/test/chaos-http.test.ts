import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";

interface Plan {
  status?: number;
  headers?: Record<string, string>;
  body?: string;
  hang?: boolean;
}

const NS_ARGS = { subscriptionId: "sub", resourceGroupName: "rg", namespaceName: "ns" };
const NAMESPACE = { location: "West US", name: "ns" };

let server: ReturnType<typeof Bun.serve> | undefined;
let plans: Plan[] = [];
let requests = 0;

function base(): string {
  if (server === undefined) {
    throw new Error("mock server not started");
  }
  return server.url.origin;
}

function client(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: base(), baseDelayMs: 2, maxRetries: 2, timeoutMs: 2_000, ...options });
}

function script(next: Plan[]): void {
  plans = [...next];
  requests = 0;
}

function jsonText(value: unknown): string {
  return JSON.stringify(value);
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(): Response | Promise<Response> {
      requests += 1;
      const plan = plans.shift();
      if (plan === undefined) {
        return new Response(jsonText({ value: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (plan.hang === true) {
        return new Promise<Response>(() => {});
      }
      return new Response(plan.body ?? null, { status: plan.status ?? 200, headers: plan.headers });
    },
  });
});

afterAll(() => {
  server?.stop(true);
});

describe("chaos: rate limiting", () => {
  test("429 honours Retry-After seconds before retrying", async () => {
    script([
      { status: 429, headers: { "Retry-After": "1" }, body: jsonText({ message: "slow down" }) },
      { status: 200, body: jsonText(NAMESPACE) },
    ]);
    const started = performance.now();
    const result = await client().namespacesGet(NS_ARGS);
    const elapsed = performance.now() - started;
    expect(result).toEqual(NAMESPACE);
    expect(requests).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    script([{ status: 429 }, { status: 429 }, { status: 200, body: jsonText({ value: [] }) }]);
    const result = await client({ baseDelayMs: 5 }).namespacesListBySubscription({
      subscriptionId: "sub",
    });
    expect(result).toEqual({ value: [] });
    expect(requests).toBe(3);
  });

  test("exhausted 429 retries surface an ApiError carrying the status", async () => {
    const body = { code: 429, message: "too many requests" };
    script([{ status: 429, body: jsonText(body) }, { status: 429, body: jsonText(body) }]);
    const error = await client({ maxRetries: 1 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual(body);
    }
    expect(requests).toBe(2);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 are retried until the service recovers", async () => {
    script([
      { status: 502, body: jsonText({ message: "bad gateway" }) },
      { status: 503, body: jsonText({ message: "unavailable" }) },
      { status: 504, body: jsonText({ message: "timeout" }) },
      { status: 200, body: jsonText(NAMESPACE) },
    ]);
    const result = await client({ maxRetries: 3 }).namespacesGet(NS_ARGS);
    expect(result).toEqual(NAMESPACE);
    expect(requests).toBe(4);
  });

  test("503 exhausts retries and reports the last body", async () => {
    const body = { code: 503, message: "down" };
    script([{ status: 503, body: jsonText(body) }, { status: 503, body: jsonText(body) }]);
    const error = await client({ maxRetries: 1 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(requests).toBe(2);
  });

  test("non-retryable 404 is reported after a single attempt", async () => {
    script([{ status: 404, body: jsonText({ code: "NotFound" }) }]);
    const error = await client({ maxRetries: 3 }).namespacesGet(NS_ARGS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound" });
    }
    expect(requests).toBe(1);
  });

  test("a stateful 503 then 429 then 200 sequence eventually succeeds", async () => {
    script([
      { status: 503, headers: { "Retry-After": "0" } },
      { status: 429, headers: { "Retry-After": "0" } },
      { status: 200, body: jsonText({ value: [{ name: "hub" }] }) },
    ]);
    const result = await client({ maxRetries: 2 }).eventHubsListAll(NS_ARGS);
    expect(result).toEqual({ value: [{ name: "hub" }] });
    expect(requests).toBe(3);
  });
});

describe("chaos: timeouts", () => {
  test("a hanging response aborts on the timeout", async () => {
    script([{ hang: true }]);
    const started = performance.now();
    const error = await client({ timeoutMs: 60, maxRetries: 0 }).operationsList().catch((err: unknown) => err);
    const elapsed = performance.now() - started;
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    const described = `${(error as Error).name} ${(error as Error).message}`.toLowerCase();
    expect(described).toContain("abort");
    expect(elapsed).toBeLessThan(2_000);
  });

  test("a timeout is retried while attempts remain", async () => {
    script([{ hang: true }, { status: 200, body: jsonText({ value: [] }) }]);
    const result = await client({ timeoutMs: 60, maxRetries: 1 }).operationsList();
    expect(result).toEqual({ value: [] });
    expect(requests).toBe(2);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a successful response is rejected", async () => {
    script([{ status: 200, body: '{"value": [1, 2' }]);
    await expect(client({ maxRetries: 0 }).operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("truncated chunk on a successful response is rejected", async () => {
    script([{ status: 200, body: '{"nextLink": "https://x", "value":' }]);
    await expect(client({ maxRetries: 0 }).namespacesGet(NS_ARGS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    script([{ status: 500, body: "<html>boom</html>" }]);
    const error = await client({ maxRetries: 0 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("an oversized response body is rejected while streaming", async () => {
    script([{ status: 200, body: jsonText({ value: "x".repeat(4_000) }) }]);
    const error = await client({ maxResponseBytes: 64, maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body exceeds size limit");
    }
  });
});

describe("chaos: empty responses", () => {
  test("an empty 204 resolves with undefined", async () => {
    script([{ status: 204 }]);
    const result = await client().namespacesDelete(NS_ARGS);
    expect(result).toBeUndefined();
    expect(requests).toBe(1);
  });

  test("a 200 with an empty body resolves with undefined", async () => {
    script([{ status: 200, body: "" }]);
    const result = await client().eventHubsDelete({ ...NS_ARGS, eventHubName: "eh" });
    expect(result).toBeUndefined();
  });

  test("concurrent requests against the stateful mock all complete", async () => {
    script([{ status: 200 }, { status: 200 }, { status: 200 }, { status: 200 }, { status: 200 }]);
    const shared = client();
    const results = await Promise.all([
      shared.operationsList(),
      shared.operationsList(),
      shared.operationsList(),
      shared.operationsList(),
      shared.operationsList(),
    ]);
    expect(results).toHaveLength(5);
    expect(requests).toBe(5);
  });
});
