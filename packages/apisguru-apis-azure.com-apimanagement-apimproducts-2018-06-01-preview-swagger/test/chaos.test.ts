import { describe, expect, test } from "bun:test";
import { ApiError, ProductClient, type FetchLike, type ProductContract } from "../src/client";
import { MAX_RETRY_AFTER_MS, TimeoutError, retryDelay } from "../src/http";

interface Call {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (call: Call, index: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function hangingFetch(counter: { value: number }): FetchLike {
  return (_input, init) => {
    counter.value += 1;
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => {
      if (signal === undefined || signal === null) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
  };
}

const SERVICE = { resourceGroupName: "rg1", serviceName: "apimService1" };
const BASE = { ...SERVICE, productId: "testproduct" };

const SAMPLE_PRODUCT: ProductContract = {
  id: "/products/testproduct",
  name: "testproduct",
  properties: { displayName: "Test Product", state: "published" },
};

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0.06" })
        : json({ value: [], nextLink: "" })
    );
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1 });
    const started = Date.now();
    const page = await client.productListByService(SERVICE);
    const elapsed = Date.now() - started;
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(50);
  });

  test("retries immediately when Retry-After is an HTTP-date in the past", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? json({ error: { code: "TooManyRequests" } }, 429, {
            "Retry-After": new Date(Date.now() - 60_000).toUTCString(),
          })
        : json({ value: [SAMPLE_PRODUCT], nextLink: "" })
    );
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1 });
    const started = Date.now();
    const page = await client.productListByService(SERVICE);
    expect(page.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("surfaces ApiError with the parsed body after exhausting 429 retries", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, {
        "Retry-After": "0",
      })
    );
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests", message: "slow down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("caps Retry-After at MAX_RETRY_AFTER_MS", () => {
    expect(retryDelay("3600", 0, 10)).toBe(MAX_RETRY_AFTER_MS);
    expect(retryDelay(new Date(Date.now() + 600_000).toUTCString(), 0, 10)).toBe(MAX_RETRY_AFTER_MS);
    expect(retryDelay("0", 0, 10)).toBe(0);
  });

  test("falls back to linear backoff for an unparsable Retry-After", () => {
    expect(retryDelay("not-a-number", 2, 10)).toBe(30);
    expect(retryDelay(null, 0, 10)).toBe(10);
    expect(retryDelay("", 1, 5)).toBe(10);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? empty(502) : json(SAMPLE_PRODUCT)
    );
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1 });
    const product = await client.productGet(BASE);
    expect(product.name).toBe("testproduct");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 followed by a 504", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) return empty(503);
      if (index === 1) return empty(504);
      return json({ value: [], nextLink: "" });
    });
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.productListByService(SERVICE);
    expect(page.nextLink).toBe("");
    expect(calls).toHaveLength(3);
  });

  test("surfaces the last 504 status after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => empty(504));
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productGet(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("retries a network error and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        throw new Error("ECONNRESET");
      }
      return json(SAMPLE_PRODUCT);
    });
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1 });
    const product = await client.productGet(BASE);
    expect(product.id).toBe("/products/testproduct");
    expect(calls).toHaveLength(2);
  });

  test("rethrows the network error after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error("EHOSTUNREACH");
    });
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 1 });
    await expect(client.productGet(BASE)).rejects.toThrow("EHOSTUNREACH");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("aborts every attempt with a TimeoutError", async () => {
    const counter = { value: 0 };
    const client = new ProductClient({
      fetch: hangingFetch(counter),
      subscriptionId: "s",
      timeoutMs: 5,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const error = await client.productGet(BASE).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
    expect(counter.value).toBe(2);
  });

  test("reports a single timeout when retries are disabled", async () => {
    const counter = { value: 0 };
    const client = new ProductClient({
      fetch: hangingFetch(counter),
      subscriptionId: "s",
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.productGet(BASE)).rejects.toThrow("timed out");
    expect(counter.value).toBe(1);
  });

  test("caller abort cancels a long Retry-After backoff", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "2" })
    );
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 3, baseDelayMs: 1 });
    const controller = new AbortController();
    const started = Date.now();
    const pending = client.productListByService(SERVICE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
  });

  test("a pre-aborted signal never issues a request", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PRODUCT));
    const client = new ProductClient({ fetch, subscriptionId: "s" });
    const controller = new AbortController();
    controller.abort();
    await expect(client.productGet(BASE, { signal: controller.signal })).rejects.toThrow(
      "Request aborted"
    );
    expect(calls).toHaveLength(0);
  });

  test("caller abort during the body read rejects the request", async () => {
    let issued = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      issued += 1;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value":'));
          init?.signal?.addEventListener("abort", () => controller.error(new Error("aborted")));
        },
      });
      return Promise.resolve(new Response(stream, { status: 200 }));
    };
    const client = new ProductClient({ fetch: fetchImpl, subscriptionId: "s", maxRetries: 2 });
    const controller = new AbortController();
    const pending = client.productListByService(SERVICE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
    expect(issued).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    const error = await client.productGet(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps the raw text body for malformed JSON on an error status", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    const error = await client.productGet(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("retries a truncated response stream and then recovers", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index > 0) {
        return json({ value: [SAMPLE_PRODUCT], nextLink: "" });
      }
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value": ['));
          controller.error(new Error("stream truncated"));
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new ProductClient({ fetch, subscriptionId: "s", baseDelayMs: 1 });
    const page = await client.productListByService(SERVICE);
    expect(page.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("returns a status result for an empty 204", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    const result = await client.productDelete({ ...BASE, ifMatch: "*" });
    expect(result).toEqual({ status: 204, etag: null });
  });

  test("preserves the ETag of a 204 response", async () => {
    const { fetch } = mockFetch(() => empty(204, { ETag: 'W/"etag-42"' }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    const result = await client.productGroupDelete({ ...BASE, groupId: "g1" });
    expect(result.status).toBe(204);
    expect(result.etag).toBe('W/"etag-42"');
  });

  test("returns a status payload for a 200 with an empty body", async () => {
    const { fetch } = mockFetch(() => empty(200, { ETag: "tag-1" }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    const result = await client.productGetEntityTag(BASE);
    expect(result).toEqual({ status: 200, etag: "tag-1" });
  });

  test("passes a literal JSON null body through", async () => {
    const { fetch } = mockFetch(() => new Response("null", { status: 200 }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    const result = await client.productGet(BASE);
    expect(result).toBeNull();
  });
});

describe("chaos: OAuth refresh races", () => {
  function refreshClient(options: {
    fetch: FetchLike;
    refresh: () => string | Promise<string>;
    maxRetries?: number;
  }): ProductClient {
    return new ProductClient({
      fetch: options.fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: options.maxRetries ?? 1,
      baseDelayMs: 1,
      refreshToken: options.refresh,
    });
  }

  test("collapses concurrent 401s into a single refresh", async () => {
    let refreshCalls = 0;
    const { fetch } = mockFetch((call) =>
      call.headers.get("Authorization") === "Bearer stale"
        ? json({ error: { code: "Unauthorized" } }, 401)
        : json({ value: [], nextLink: "" })
    );
    const client = refreshClient({
      fetch,
      refresh: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `fresh-${refreshCalls}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.productListByService(SERVICE))
    );
    expect(results).toHaveLength(8);
    expect(refreshCalls).toBe(1);
    expect(client.currentToken).toBe("fresh-1");
  });

  test("every waiter retries with the refreshed token", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((call) => {
      const auth = call.headers.get("Authorization") ?? "none";
      seen.push(auth);
      return auth === "Bearer stale"
        ? json({ error: { code: "Unauthorized" } }, 401)
        : json(SAMPLE_PRODUCT);
    });
    const client = refreshClient({ fetch, refresh: () => "fresh-token" });
    const products = await Promise.all([
      client.productGet(BASE),
      client.productGet(BASE),
      client.productGet(BASE),
    ]);
    expect(products.every((product) => product.name === "testproduct")).toBe(true);
    expect(seen.filter((auth) => auth === "Bearer stale")).toHaveLength(3);
    expect(seen.filter((auth) => auth === "Bearer fresh-token")).toHaveLength(3);
  });

  test("refreshes at most once per request", async () => {
    let refreshCalls = 0;
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = refreshClient({
      fetch,
      maxRetries: 2,
      refresh: () => {
        refreshCalls += 1;
        return `fresh-${refreshCalls}`;
      },
    });
    const error = await client.productGet(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(refreshCalls).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries the refresh on the next request after a failure", async () => {
    let refreshCalls = 0;
    const { fetch } = mockFetch((call) =>
      call.headers.get("Authorization") === "Bearer stale"
        ? json({ error: { code: "Unauthorized" } }, 401)
        : json(SAMPLE_PRODUCT)
    );
    const client = refreshClient({
      fetch,
      maxRetries: 0,
      refresh: () => {
        refreshCalls += 1;
        if (refreshCalls === 1) {
          throw new Error("refresh endpoint unavailable");
        }
        return "fresh-token";
      },
    });
    await expect(client.productGet(BASE)).rejects.toThrow("refresh endpoint unavailable");
    const product = await client.productGet(BASE);
    expect(product.name).toBe("testproduct");
    expect(refreshCalls).toBe(2);
  });

  test("leaves a 401 as an ApiError when no refresh hook is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new ProductClient({
      fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 2,
    });
    await expect(client.productGet(BASE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("a later expiry triggers a second refresh wave", async () => {
    let refreshCalls = 0;
    let valid = "token-1";
    const { fetch } = mockFetch((call) => {
      const auth = call.headers.get("Authorization") ?? "";
      return auth === `Bearer ${valid}`
        ? json(SAMPLE_PRODUCT)
        : json({ error: { code: "Unauthorized" } }, 401);
    });
    const client = refreshClient({
      fetch,
      refresh: () => {
        refreshCalls += 1;
        valid = `token-${refreshCalls + 1}`;
        return valid;
      },
    });
    const first = await Promise.all([client.productGet(BASE), client.productGet(BASE)]);
    expect(first).toHaveLength(2);
    expect(refreshCalls).toBe(1);
    valid = "expired";
    await client.productGet(BASE);
    expect(refreshCalls).toBe(2);
  });
});
