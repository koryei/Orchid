import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const ATOM = '<?xml version="1.0"?><feed><title>Channel 4</title></feed>';

interface Call {
  readonly url: URL;
  readonly attempt: number;
}

type Handler = (
  url: URL,
  attempt: number,
  init: RequestInit | undefined
) => Response | Promise<Response>;

function mock(handler: Handler): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, attempt: calls.length + 1 });
    return handler(url, calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function xml(body: string = ATOM, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/atom+xml", ...headers },
  });
}

function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new Error("The operation was aborted"));
    });
  });
}

async function settle(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    (value: unknown) => value,
    (error: unknown) => error
  );
}

function truncated(): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("<feed>"));
      controller.error(new Error("truncated chunk"));
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "application/atom+xml" },
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours a fractional Retry-After header before succeeding", async () => {
    const { fetch, calls } = mock((_url, attempt) =>
      attempt === 1 ? xml("slow down", 429, { "Retry-After": "0.05" }) : xml()
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 0 });
    const started = Date.now();
    const doc = await client.aToZ();
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(30);
  });

  test("surfaces the final 429 as ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mock(() => xml("too many", 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await settle(client.categories());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toBe("too many");
    }
    expect(calls).toHaveLength(3);
  });

  test("recovers from a mixed 429, 502, 503 sequence", async () => {
    const statuses = [429, 502, 503];
    const { fetch, calls } = mock((_url, attempt) => {
      const status = statuses[attempt - 1];
      return status === undefined ? xml() : xml("transient", status);
    });
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const doc = await client.comingSoon();
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(4);
  });

  test("Retry-After falls back to linear backoff when the header is absent", async () => {
    const { fetch, calls } = mock((_url, attempt) => (attempt === 1 ? xml("busy", 429) : xml()));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const doc = await client.popularBrands();
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 gateway error then succeeds", async () => {
    const { fetch, calls } = mock((_url, attempt) => (attempt === 1 ? xml("bad gateway", 502) : xml()));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const doc = await client.aToZ();
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 service unavailable then succeeds", async () => {
    const { fetch, calls } = mock((_url, attempt) => (attempt === 1 ? xml("unavailable", 503) : xml()));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const doc = await client.collection({ collection_name: "box" });
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 gateway timeout then succeeds", async () => {
    const { fetch, calls } = mock((_url, attempt) => (attempt === 1 ? xml("gateway timeout", 504) : xml()));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const doc = await client.search({ q: "crowd" });
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a persistent 504 after every retry", async () => {
    const { fetch, calls } = mock(() => xml("still down", 504));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await settle(client.searchPage({ q: "crowd", pageno: 2 }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 500 server error", async () => {
    const { fetch, calls } = mock(() => xml("boom", 500));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await settle(client.categories());
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404 client error", async () => {
    const { fetch, calls } = mock(() => xml("missing", 404));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await settle(client.category({ category: "comedy" }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs and retries it", async () => {
    const { fetch, calls } = mock((_url, _attempt, init) => hang(init));
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    const error = await settle(client.aToZ());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("abort");
    }
    expect(calls).toHaveLength(2);
  });

  test("recovers when the retry after a timeout completes", async () => {
    const { fetch, calls } = mock((_url, attempt, init) => (attempt === 1 ? hang(init) : xml()));
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 2, baseDelayMs: 1 });
    const doc = await client.aToZ();
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("a zero retry budget surfaces the timeout immediately", async () => {
    const { fetch, calls } = mock((_url, _attempt, init) => hang(init));
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    const error = await settle(client.aToZ());
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("a caller signal aborts the in-flight request", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mock((_url, _attempt, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")));
        queueMicrotask(() => controller.abort());
      })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await settle(client.aToZ({}, { signal: controller.signal }));
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(1);
  });
});
