import { describe, expect, test } from "bun:test";
import { ApiError, BrandLoversClient, type ClientOptions, type FetchLike } from "../src/client";

/**
 * Stateful chaos mock HTTP server.
 *
 * Each queued script describes the behaviour of exactly one request: a status
 * code, a raw body, extra headers (for `Retry-After`), a hang (to exercise
 * AbortController timeouts) or a transport error. Once the queue is empty the
 * fallback script answers every further request.
 */

interface Script {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  hang?: boolean;
  error?: string;
}

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
}

class ChaosServer {
  readonly calls: Recorded[] = [];
  readonly fetch: FetchLike;
  private readonly queue: Script[] = [];
  private fallback: Script = { status: 200, body: "{}" };

  constructor() {
    this.fetch = (input, init) => this.handle(input, init);
  }

  enqueue(...scripts: Script[]): this {
    this.queue.push(...scripts);
    return this;
  }

  always(script: Script): this {
    this.fallback = script;
    return this;
  }

  private async handle(input: string | URL | Request, init?: RequestInit): Promise<Response> {
    const url = new URL(input instanceof Request ? input.url : String(input));
    this.calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("authorization"),
    });
    const script = this.queue.shift() ?? this.fallback;
    if (script.error !== undefined) {
      throw new Error(script.error);
    }
    if (script.hang === true) {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        const abort = (): void => reject(new Error("The operation was aborted"));
        if (signal?.aborted === true) {
          abort();
          return;
        }
        signal?.addEventListener("abort", abort, { once: true });
      });
    }
    return new Response(script.body ?? null, { status: script.status ?? 200, headers: script.headers });
  }
}

function makeClient(server: ChaosServer, options: Partial<ClientOptions> = {}): BrandLoversClient {
  return new BrandLoversClient({ fetch: server.fetch, baseDelayMs: 1, ...options });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.catch((error: unknown) => error);
}

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("retries 429 twice and then succeeds", async () => {
    const server = new ChaosServer().enqueue(
      { status: 429, body: JSON.stringify({ message: "slow down" }), headers: { "Retry-After": "0" } },
      { status: 429, headers: { "Retry-After": "0" } },
      { status: 200, body: JSON.stringify({ orders: [], metadata: [] }) }
    );
    const page = await makeClient(server, { maxRetries: 3 }).op("listOrders").call();
    expect(server.calls).toHaveLength(3);
    expect(page).toEqual({ orders: [], metadata: [] });
  });

  test("waits for the Retry-After delay before the next attempt", async () => {
    const server = new ChaosServer().enqueue(
      { status: 429, headers: { "Retry-After": "0.05" } },
      { status: 200, body: "{}" }
    );
    const started = performance.now();
    await makeClient(server, { maxRetries: 1 }).op("listTickets").call();
    expect(performance.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces the 429 body once retries are exhausted", async () => {
    const server = new ChaosServer().always({ status: 429, body: JSON.stringify({ message: "slow down" }) });
    const error = await capture(makeClient(server, { maxRetries: 1 }).op("listTickets").call());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).body).toEqual({ message: "slow down" });
    expect(server.calls).toHaveLength(2);
  });

  test("keeps a non-JSON 429 body as text", async () => {
    const server = new ChaosServer().always({ status: 429, body: "rate limited" });
    const error = await capture(makeClient(server, { maxRetries: 0 }).op("listOrders").call());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).body).toBe("rate limited");
  });

  test("falls back to linear backoff without a Retry-After header", async () => {
    const server = new ChaosServer().enqueue({ status: 429 }, { status: 429 }, { status: 200, body: "{}" });
    await makeClient(server, { maxRetries: 2, baseDelayMs: 1 }).op("listProducts").call();
    expect(server.calls).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 and then succeeds", async () => {
    const server = new ChaosServer().enqueue({ status: 502 }, { status: 200, body: "{}" });
    await makeClient(server, { maxRetries: 2 }).op("listOrders").call();
    expect(server.calls).toHaveLength(2);
  });

  test("retries 503 and 504 in sequence", async () => {
    const server = new ChaosServer().enqueue({ status: 503 }, { status: 504 }, { status: 200, body: "{}" });
    await makeClient(server, { maxRetries: 2 }).op("getProduct").call({ skuSellerId: "SKU-1" });
    expect(server.calls).toHaveLength(3);
  });

  test("gives up on 504 after the retry budget", async () => {
    const server = new ChaosServer().always({ status: 504, body: JSON.stringify({ message: "gateway timeout" }) });
    const error = await capture(makeClient(server, { maxRetries: 0 }).op("listOrders").call());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(server.calls).toHaveLength(1);
  });

  test("does not retry a 400 client error", async () => {
    const server = new ChaosServer().always({ status: 400, body: JSON.stringify({ message: "bad request" }) });
    await capture(makeClient(server, { maxRetries: 3 }).op("createProduct").call({ skuSellerId: "SKU-1" }));
    expect(server.calls).toHaveLength(1);
  });

  test("retries a transport error and then succeeds", async () => {
    const server = new ChaosServer().enqueue({ error: "socket hang up" }, { status: 200, body: "{}" });
    await makeClient(server, { maxRetries: 1 }).op("listOrders").call();
    expect(server.calls).toHaveLength(2);
  });

  test("rethrows the transport error when retries are exhausted", async () => {
    const server = new ChaosServer().always({ error: "connection reset" });
    const error = await capture(makeClient(server, { maxRetries: 1 }).op("listOrders").call());
    expect((error as Error).message).toBe("connection reset");
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request with a timeout error", async () => {
    const server = new ChaosServer().always({ hang: true });
    const error = await capture(makeClient(server, { timeoutMs: 10, maxRetries: 0 }).op("listOrders").call());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
    expect((error as ApiError).message).toContain("timed out");
  });

  test("does not retry a timed out request", async () => {
    const server = new ChaosServer().always({ hang: true });
    await capture(makeClient(server, { timeoutMs: 10, maxRetries: 3 }).op("listTickets").call());
    expect(server.calls).toHaveLength(1);
  });

  test("propagates a caller abort during a hanging request", async () => {
    const server = new ChaosServer().always({ hang: true });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    const error = await capture(
      makeClient(server, { timeoutMs: 5_000, maxRetries: 2 })
        .op("listOrders")
        .call({}, { signal: controller.signal })
    );
    expect(controller.signal.aborted).toBe(true);
    expect(error instanceof Error).toBe(true);
    expect(server.calls).toHaveLength(1);
  });

  test("refuses an already aborted signal before touching the network", async () => {
    const server = new ChaosServer();
    const controller = new AbortController();
    controller.abort();
    const error = await capture(
      makeClient(server).op("listOrders").call({}, { signal: controller.signal })
    );
    expect((error as Error).message).toBe("Request aborted");
    expect(server.calls).toHaveLength(0);
  });
});
