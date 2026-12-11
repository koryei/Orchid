import { describe, expect, test } from "bun:test";
import { ApiError, KeyVaultClient, type FetchLike } from "../src/client";
import { errorBody, listBody, withChaosServer } from "./chaos-server";

const SLOW = 1;

function clientFor(url: string, extra: Partial<ConstructorParameters<typeof KeyVaultClient>[0]> = {}): KeyVaultClient {
  return new KeyVaultClient({
    baseUrl: url,
    maxRetries: 2,
    baseDelayMs: SLOW,
    timeoutMs: 2_000,
    ...extra,
  });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: unknown) => error
  );
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds before retrying", async () => {
    await withChaosServer(
      [
        { status: 429, body: errorBody("slow down"), headers: { "Retry-After": "1" } },
        { status: 200, body: listBody("k1", "k2") },
      ],
      async (server) => {
        const client = clientFor(server.url);
        const started = Date.now();
        const result = await client.getKeys();
        const elapsed = Date.now() - started;
        expect(result.value?.map((item) => item.id)).toEqual(["k1", "k2"]);
        expect(server.requests).toHaveLength(2);
        expect(elapsed).toBeGreaterThanOrEqual(900);
      }
    );
  });

  test("falls back to exponential backoff for a non-numeric Retry-After", async () => {
    await withChaosServer(
      [
        { status: 429, body: errorBody("slow"), headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } },
        { status: 200, body: listBody("k1") },
      ],
      async (server) => {
        const client = clientFor(server.url);
        const started = Date.now();
        await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "k1" }] });
        expect(server.requests).toHaveLength(2);
        expect(Date.now() - started).toBeLessThan(900);
      }
    );
  });

  test("surfaces the final 429 as an ApiError once retries are exhausted", async () => {
    await withChaosServer([{ status: 429, body: errorBody("throttled"), headers: { "Retry-After": "0" } }], async (server) => {
      const client = clientFor(server.url, { maxRetries: 2 });
      const error = await caught(client.getSecrets());
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ error: { code: "Chaos", message: "throttled" } });
      }
      expect(server.requests).toHaveLength(3);
    });
  });

  test("each concurrent caller retries independently", async () => {
    await withChaosServer(
      (index) => (index < 4 ? { status: 429, body: errorBody("burst"), headers: { "Retry-After": "0" } } : { status: 200, body: listBody("ok") }),
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 1 });
        const results = await Promise.all([client.getKeys(), client.getKeys(), client.getKeys(), client.getKeys()]);
        expect(results).toHaveLength(4);
        expect(server.requests).toHaveLength(8);
      }
    );
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    await withChaosServer([{ status: 502, body: errorBody("bad gateway") }, { status: 200, body: listBody("k") }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "k" }] });
      expect(server.requests).toHaveLength(2);
    });
  });

  test("retries 503 then succeeds", async () => {
    await withChaosServer([{ status: 503, body: errorBody("unavailable") }, { status: 200, body: listBody("s") }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.getSecrets()).resolves.toEqual({ value: [{ id: "s" }] });
      expect(server.requests).toHaveLength(2);
    });
  });

  test("retries 504 then succeeds", async () => {
    await withChaosServer([{ status: 504, body: errorBody("gateway timeout") }, { status: 200, body: listBody("c") }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.getCertificates()).resolves.toEqual({ value: [{ id: "c" }] });
      expect(server.requests).toHaveLength(2);
    });
  });

  test("walks a stateful 429 -> 502 -> 504 -> 200 sequence", async () => {
    await withChaosServer(
      [
        { status: 429, body: errorBody("slow"), headers: { "Retry-After": "0" } },
        { status: 502, body: errorBody("bad gateway") },
        { status: 504, body: errorBody("timeout") },
        { status: 200, body: listBody("final") },
      ],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 3 });
        await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "final" }] });
        expect(server.requests).toHaveLength(4);
      }
    );
  });

  test("does not retry a 500 and keeps the parsed body", async () => {
    await withChaosServer([{ status: 500, body: errorBody("boom") }], async (server) => {
      const client = clientFor(server.url);
      const error = await caught(client.getKeys());
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(500);
        expect(error.body).toEqual({ error: { code: "Chaos", message: "boom" } });
      }
      expect(server.requests).toHaveLength(1);
    });
  });

  test("retries keep the method, path, query and JSON body", async () => {
    await withChaosServer([{ status: 503, body: errorBody("unavailable") }, { status: 200, body: '{"value":"v"}' }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.setSecret("my-secret", { value: "v" })).resolves.toEqual({ value: "v" });
      expect(server.requests).toHaveLength(2);
      for (const request of server.requests) {
        expect(request.method).toBe("PUT");
        expect(request.pathname).toBe("/secrets/my-secret");
        expect(request.search).toContain("api-version=7.0-preview");
        expect(request.body).toBe('{"value":"v"}');
      }
    });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via the per-attempt timeout", async () => {
    await withChaosServer([{ status: 200, body: listBody("late"), delayMs: 400 }], async (server) => {
      const client = clientFor(server.url, { timeoutMs: 25, maxRetries: 0 });
      const started = Date.now();
      await expect(client.getKeys()).rejects.toBeDefined();
      expect(Date.now() - started).toBeLessThan(350);
    });
  });

  test("a caller abort during Retry-After backoff stops immediately", async () => {
    await withChaosServer([{ status: 429, body: errorBody("slow"), headers: { "Retry-After": "30" } }], async (server) => {
      const client = clientFor(server.url, { maxRetries: 5 });
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 30);
      const started = Date.now();
      await expect(client.getKeys({}, { signal: controller.signal })).rejects.toBeDefined();
      expect(Date.now() - started).toBeLessThan(1_000);
      expect(server.requests).toHaveLength(1);
    });
  });

  test("an already-aborted signal rejects without touching the network", async () => {
    await withChaosServer([{ status: 200, body: listBody("never") }], async (server) => {
      const client = clientFor(server.url);
      const controller = new AbortController();
      controller.abort();
      await expect(client.getKeys({}, { signal: controller.signal })).rejects.toThrow("aborted");
      expect(server.requests).toHaveLength(0);
    });
  });

  test("retries a network failure and then succeeds", async () => {
    await withChaosServer([{ status: 200, body: listBody("net") }], async (server) => {
      let calls = 0;
      const flaky: FetchLike = (input, init) => {
        calls += 1;
        if (calls === 1) {
          return Promise.reject(new TypeError("connection reset"));
        }
        return globalThis.fetch(input, init);
      };
      const client = clientFor(server.url, { fetch: flaky, maxRetries: 2 });
      await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "net" }] });
      expect(calls).toBe(2);
      expect(server.requests).toHaveLength(1);
    });
  });

  test("surfaces a permanent network failure after retries", async () => {
    let calls = 0;
    const broken: FetchLike = () => {
      calls += 1;
      return Promise.reject(new TypeError("offline"));
    };
    const client = new KeyVaultClient({ baseUrl: "https://vault.test", fetch: broken, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getKeys()).rejects.toThrow("offline");
    expect(calls).toBe(3);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    await withChaosServer([{ status: 200, body: "{not-json" }], async (server) => {
      const client = clientFor(server.url, { maxRetries: 0 });
      const error = await caught(client.getKeys());
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.message).toBe("Malformed JSON response");
      }
    });
  });

  test("retries a 503 whose body is not JSON, then succeeds", async () => {
    await withChaosServer([{ status: 503, body: "<html>down</html>" }, { status: 200, body: listBody("ok") }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "ok" }] });
      expect(server.requests).toHaveLength(2);
    });
  });

  test("handles an empty 204 No Content response", async () => {
    await withChaosServer([{ status: 204 }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.purgeDeletedKey("gone")).resolves.toBeUndefined();
      expect(server.requests).toHaveLength(1);
      expect(server.requests[0]?.method).toBe("DELETE");
    });
  });

  test("handles an empty 200 body", async () => {
    await withChaosServer([{ status: 200, body: "" }], async (server) => {
      const client = clientFor(server.url, { maxRetries: 0 });
      await expect(client.getKeys()).resolves.toBeUndefined();
    });
  });

  test("keeps a truncated JSON error body as text", async () => {
    await withChaosServer([{ status: 400, body: '{"error":{"code":"Bad' }], async (server) => {
      const client = clientFor(server.url, { maxRetries: 0 });
      const error = await caught(client.getKeys());
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(400);
        expect(error.body).toBe('{"error":{"code":"Bad');
      }
      expect(server.requests).toHaveLength(1);
    });
  });
});
