import { afterEach, describe, expect, test } from "bun:test";
import {
  MastodonApiError,
  MastodonClient,
} from "../src/client";
import { GuardError } from "../src/guards";
import {
  ResilientMastodonClient,
  backoffDelay,
  parseRetryAfter,
  resolveRetryPolicy,
} from "../src/resilience";
import {
  type MockServer,
  emptyReply,
  hangReply,
  jsonReply,
  outageReply,
  rateLimitReply,
  recordingSleep,
  startMock,
  textReply,
  truncatedReply,
} from "./chaos-helpers";

let mock: MockServer | null = null;

afterEach(() => {
  mock?.stop();
  mock = null;
});

const boot = (): MockServer => {
  mock = startMock();
  return mock;
};

describe("chaos: Retry-After backoff", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const server = boot();
    server.push(rateLimitReply("1"));
    server.push(rateLimitReply("2"));
    server.push(jsonReply({ id: "ok" }, 200));
    const recorder = recordingSleep();
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      { sleep: recorder.sleep, policy: { maxRetries: 3, maxDelayMs: 5_000 } }
    );
    const result = await client.verifyCredentials();
    expect(result).toEqual({ id: "ok" });
    expect(server.hits.length).toBe(3);
    expect(recorder.delays).toEqual([1000, 2000]);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const server = boot();
    server.push(rateLimitReply());
    server.push(rateLimitReply());
    server.push(jsonReply({ ok: true }));
    const recorder = recordingSleep();
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      { sleep: recorder.sleep, policy: { maxRetries: 3, baseDelayMs: 10, maxDelayMs: 40 } }
    );
    await client.getInstance();
    expect(recorder.delays).toEqual([10, 20]);
  });

  test("exhausted retries surface the final 429 as MastodonApiError", async () => {
    const server = boot();
    server.push(rateLimitReply("0"));
    server.push(rateLimitReply("0"));
    const recorder = recordingSleep();
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      { sleep: recorder.sleep, policy: { maxRetries: 1 } }
    );
    await expect(client.getInstance()).rejects.toBeInstanceOf(MastodonApiError);
    expect(server.hits.length).toBe(2);
  });

  test("Retry-After parsing accepts seconds, HTTP dates and rejects junk", () => {
    expect(parseRetryAfter("3")).toBe(3000);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("   ")).toBeUndefined();
    expect(parseRetryAfter("soon")).toBeUndefined();
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBe(0);
  });

  test("backoff is capped by the policy ceiling", () => {
    const policy = resolveRetryPolicy({ baseDelayMs: 100, maxDelayMs: 250 });
    expect(backoffDelay(policy, 0)).toBe(100);
    expect(backoffDelay(policy, 2)).toBe(250);
    expect(backoffDelay(policy, 0, 9_000)).toBe(250);
    expect(backoffDelay(policy, 0, -5)).toBe(0);
  });
});

describe("chaos: transient upstream outages", () => {
  test("502 then 503 then 504 are all retried before success", async () => {
    const server = boot();
    server.push(outageReply(502));
    server.push(outageReply(503));
    server.push(outageReply(504));
    server.push(jsonReply({ id: "recovered" }));
    const recorder = recordingSleep();
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      { sleep: recorder.sleep, policy: { maxRetries: 3, baseDelayMs: 1 } }
    );
    await expect(client.getStatus("1")).resolves.toEqual({ id: "recovered" });
    expect(server.hits.length).toBe(4);
  });

  test("a permanent 500 is never retried", async () => {
    const server = boot();
    server.push(jsonReply({ error: "boom" }, 500));
    const recorder = recordingSleep();
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      { sleep: recorder.sleep, policy: { maxRetries: 3 } }
    );
    await expect(client.getStatus("1")).rejects.toBeInstanceOf(MastodonApiError);
    expect(server.hits.length).toBe(1);
    expect(recorder.delays).toEqual([]);
  });

  test("onRetry reports every retried status in order", async () => {
    const server = boot();
    server.push(outageReply(503));
    server.push(rateLimitReply("0"));
    server.push(jsonReply({ ok: true }));
    const seen: number[] = [];
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      {
        sleep: recordingSleep().sleep,
        policy: { maxRetries: 2, baseDelayMs: 1 },
        onRetry: (event) => seen.push(event.status),
      }
    );
    await client.getInstance();
    expect(seen).toEqual([503, 429]);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging response is aborted by the client timeout", async () => {
    const server = boot();
    server.push(hangReply);
    const client = new ResilientMastodonClient(
      { baseUrl: server.origin, fetch: fetch },
      { timeoutMs: 40 }
    );
    const started = performance.now();
    await expect(client.getInstance()).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("a caller AbortSignal cancels the request early", async () => {
    const server = boot();
    server.push(hangReply);
    const controller = new AbortController();
    const client = new MastodonClient({ baseUrl: server.origin, fetch: fetch });
    const pending = client.request("GET", "/api/v1/instance", { signal: controller.signal });
    controller.abort(new Error("caller cancelled"));
    await expect(pending).rejects.toThrow();
  });

  test("an already aborted signal fails before the request body is read", async () => {
    const server = boot();
    const controller = new AbortController();
    controller.abort(new Error("already gone"));
    const client = new ResilientMastodonClient({ baseUrl: server.origin, fetch: fetch }, { timeoutMs: 50 });
    await expect(
      client.request("GET", "/api/v1/instance", { signal: controller.signal })
    ).rejects.toThrow();
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a success status is returned as raw text", async () => {
    const server = boot();
    server.push(textReply('{"id": "1", oops', 200));
    const client = new MastodonClient({ baseUrl: server.origin, fetch: fetch });
    await expect(client.getStatus("1")).resolves.toBe('{"id": "1", oops');
  });

  test("a truncated streamed body does not throw", async () => {
    const server = boot();
    server.push(truncatedReply);
    const client = new MastodonClient({ baseUrl: server.origin, fetch: fetch });
    await expect(client.getStatus("1")).resolves.toBe('{"id":"1","content":');
  });

  test("204 No Content resolves to undefined", async () => {
    const server = boot();
    server.push(emptyReply(204));
    const client = new MastodonClient({ baseUrl: server.origin, fetch: fetch });
    await expect(client.deleteStatus("1")).resolves.toBeUndefined();
    expect(server.hits[0]?.method).toBe("DELETE");
  });

  test("404 with an HTML error page still raises a typed error", async () => {
    const server = boot();
    server.push(textReply("<html>not found</html>", 404));
    const client = new MastodonClient({ baseUrl: server.origin, fetch: fetch });
    try {
      await client.getAccount("missing");
      throw new Error("expected failure");
    } catch (error) {
      expect(error instanceof MastodonApiError).toBe(true);
      if (error instanceof MastodonApiError) {
        expect(error.status).toBe(404);
        expect(error.body.error).toBeUndefined();
      }
    }
  });

  test("a request path must be root-relative", async () => {
    const server = boot();
    const client = new MastodonClient({ baseUrl: server.origin, fetch: fetch });
    await expect(client.request("GET", "api/v1/instance")).rejects.toBeInstanceOf(GuardError);
    expect(server.hits.length).toBe(0);
  });
});
