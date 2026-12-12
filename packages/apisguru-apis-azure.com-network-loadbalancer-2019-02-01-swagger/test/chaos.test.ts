import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type LoadBalancerListResult,
} from "../src/client";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Handler = (
  call: number,
  url: URL,
  init: RequestInit | undefined
) => Response | Promise<Response>;

function mockFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

const LIST: LoadBalancerListResult = { value: [{ name: "lb", location: "westus" }] };

describe("rate limits and Retry-After", () => {
  test("429 with Retry-After seconds backs off then succeeds", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.02" }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
  });

  test("429 with an HTTP-date Retry-After in the past falls back to base backoff", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({}, 429, { "Retry-After": past }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After uses linear backoff", async () => {
    const { fetch, calls } = mockFetch((call) => (call < 3 ? json({}, 429) : json(LIST)));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(3);
  });

  test("a non-numeric Retry-After falls back to the base backoff", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({}, 429, { "Retry-After": "later" }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("exhausted 429 retries surface an ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Throttled" }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancers.list(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "Throttled" });
    }
    expect(calls).toHaveLength(2);
  });

  test("a retried PUT re-sends the same body", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ name: "lb" }, 201)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.loadBalancers.createOrUpdate({ ...BASE, body: { tags: { team: "core" } } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT"]);
    expect(calls[1]?.body).toBe(calls[0]?.body);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });
});

describe("transient outages", () => {
  test("502 is retried then succeeds", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("503 is retried then succeeds", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("504 is retried then succeeds", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "gateway timeout" }, 504) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("a mixed 429 then 503 then 200 sequence recovers", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call === 1) return json({}, 429, { "Retry-After": "0" });
      if (call === 2) return json({}, 503);
      return json(LIST);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(3);
  });

  test("exhausted 503 retries stop after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.probes.list(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(3);
  });

  test("network failures are retried then succeed", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("ECONNRESET");
      return json(LIST);
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(attempts).toBe(2);
  });

  test("exhausted network failures throw the last error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("ECONNREFUSED");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.loadBalancers.list(BASE)).rejects.toThrow("ECONNREFUSED");
  });
});
