import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Site } from "../src/client";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const sampleSite: Site = { siteid: 3, name: "chaos.test" };

function hangingFetch(message = "aborted by timeout"): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted === true) {
        reject(new Error(message));
        return;
      }
      signal?.addEventListener("abort", () => reject(new Error(message)), { once: true });
    });
}

describe("chaos: rate limits and transient outages", () => {
  test("waits for a fractional Retry-After before retrying a 429", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "too_many_requests" }, 429, { "Retry-After": "0.05" }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = performance.now();
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(performance.now() - started).toBeGreaterThanOrEqual(30);
    expect(calls).toHaveLength(2);
  });

  test("gives up after exhausting 429 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "too_many_requests" }, 429));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getSites().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: "too_many_requests" });
    }
    expect(calls).toHaveLength(3);
  });

  test("falls back to exponential backoff for an unparsable Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "busy" }, 429, { "Retry-After": "later" }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(calls).toHaveLength(2);
  });

  test("keeps the request URL identical across retries", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "busy" }, 429, { "Retry-After": "0.01" }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await client.getSites({ name: "chaos", limit: 4 });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(calls[1]?.url);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("limit")).toBe("4");
  });

  test("retries a 502 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("bad gateway", { status: 502 }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(calls).toHaveLength(2);
  });

  test("retries consecutive 503 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? new Response("unavailable", { status: 503 }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("gateway timeout", { status: 504 }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 502 when retries are disabled", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSites()).rejects.toThrow("HTTP 502");
    expect(calls).toHaveLength(1);
  });

  test("a zero retry budget makes exactly one attempt", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "busy" }, 503));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSites()).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(1);
  });

  test("retries a transient network error", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt < 3) throw new Error("ECONNRESET");
      return json([sampleSite]);
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(attempt).toBe(3);
  });

  test("surfaces the last network error when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error("ECONNREFUSED");
    });
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getSites()).rejects.toThrow("ECONNREFUSED");
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request after the configured timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    await expect(client.getSites()).rejects.toThrow("aborted by timeout");
  });

  test("retries after a timeout and then succeeds", async () => {
    let call = 0;
    const hanging = hangingFetch();
    const fetchImpl: FetchLike = async (input, init) => {
      call += 1;
      if (call === 1) return hanging(input, init);
      return json([sampleSite]);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 2, baseDelayMs: 1 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(call).toBe(2);
  });

  test("propagates a caller abort as a rejection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")), { once: true });
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getSites({}, { signal: controller.signal })).rejects.toThrow("caller aborted");
  });

  test("a request that timed out leaves the client usable", async () => {
    let call = 0;
    const hanging = hangingFetch();
    const fetchImpl: FetchLike = async (input, init) => {
      call += 1;
      if (call === 1) return hanging(input, init);
      return json([sampleSite]);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 0 });
    await expect(client.getSites()).rejects.toThrow("aborted by timeout");
    expect(await client.getSites()).toEqual([sampleSite]);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getTags().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const { fetch } = mockFetch(() => new Response("<html>boom</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getTags().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.deleteSiteById(4)).toBeUndefined();
  });

  test("returns an empty string for an empty text export", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.getExportLogs({ format: "csv" })).toBe("");
  });

  test("returns undefined for an empty 200 JSON body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    expect(await client.getSites()).toBeUndefined();
  });

  test("re-sends the identical body when retrying a POST", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("bad gateway", { status: 502 }) : json(sampleSite, 201)
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const body = { access_url: "https://example.test", name: "retry" };
    expect(await client.createSite(body)).toEqual(sampleSite);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toBe(calls[1]?.body);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });
});
