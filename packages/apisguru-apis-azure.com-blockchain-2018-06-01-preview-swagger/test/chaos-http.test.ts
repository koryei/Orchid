import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const SUB = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RG = "mygroup";
const MEMBER = "contosemember1";
const SECRET = "chaos-secret-token-value";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A fetch stub replaying a scripted sequence of responses (the last step repeats). */
function scripted(steps: Array<() => Response | Promise<Response>>): {
  fetch: FetchLike;
  count: () => number;
} {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    const step = steps[Math.min(calls, steps.length - 1)];
    calls += 1;
    if (!step) {
      throw new Error("empty response script");
    }
    return step();
  };
  return { fetch: fetchImpl, count: () => calls };
}

/** A fetch stub that never answers on its own and only settles when aborted. */
function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal || signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

describe("chaos: rate limiting", () => {
  test("429 honours Retry-After instead of the configured base delay", async () => {
    const { fetch, count } = scripted([
      () => json({ message: "slow down" }, 429, { "Retry-After": "1" }),
      () => json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 5000, maxRetries: 1 });
    const started = Date.now();
    await expect(client.skusList(SUB)).resolves.toEqual({ value: [] });
    const elapsed = Date.now() - started;
    expect(count()).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(elapsed).toBeLessThan(4000);
  });

  test("429 Retry-After is capped so a hostile header cannot stall the client", async () => {
    const { fetch, count } = scripted([
      () => json({ message: "slow down" }, 429, { "Retry-After": "3" }),
      () => json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.skusList(SUB)).resolves.toEqual({ value: [] });
    const elapsed = Date.now() - started;
    expect(count()).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(1800);
    expect(elapsed).toBeLessThan(3500);
  });

  test("non-numeric Retry-After falls back to linear backoff", async () => {
    const { fetch, count } = scripted([
      () => json({ message: "slow down" }, 429, { "Retry-After": "later" }),
      () => json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.skusList(SUB)).resolves.toEqual({ value: [] });
    expect(count()).toBe(2);
  });

  test("exhausted 429 surfaces ApiError with the parsed body", async () => {
    const { fetch, count } = scripted([() => json({ message: "slow down" }, 429, { "Retry-After": "0" })]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.blockchainMembersList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(count()).toBe(2);
  });

  test("two consecutive 429s consume two retries before succeeding", async () => {
    const { fetch, count } = scripted([
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" }),
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" }),
      () => json({ value: [{ name: "member" }] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.blockchainMembersListAll(SUB)).resolves.toEqual({ value: [{ name: "member" }] });
    expect(count()).toBe(3);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and then succeeds", async () => {
    const { fetch, count } = scripted([() => json({ message: "bad gateway" }, 502), () => json({ value: [] })]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(count()).toBe(2);
  });

  test("503 followed by 504 is retried until success", async () => {
    const { fetch, count } = scripted([
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "gateway timeout" }, 504),
      () => json({ name: MEMBER }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.blockchainMembersGet(SUB, RG, MEMBER)).resolves.toEqual({ name: MEMBER });
    expect(count()).toBe(3);
  });

  test("exhausted 504 surfaces ApiError with status 504", async () => {
    const { fetch } = scripted([() => json({ message: "gateway timeout" }, 504)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.transactionNodesList(SUB, RG, MEMBER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
  });

  test("a network failure is retried and then succeeds", async () => {
    const { fetch, count } = scripted([
      () => Promise.reject(new Error("socket hang up")),
      () => json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.skusList(SUB)).resolves.toEqual({ value: [] });
    expect(count()).toBe(2);
  });

  test("an exhausted network failure never leaks the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connection reset with ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.skusList(SUB).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[REDACTED]");
  });

  test("does not retry a 400 client error", async () => {
    const { fetch, count } = scripted([() => json({ message: "bad request" }, 400)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.blockchainMembersList(SUB, RG)).rejects.toThrow("HTTP 400");
    expect(count()).toBe(1);
  });

  test("does not retry a 404 client error", async () => {
    const { fetch, count } = scripted([() => json({ message: "missing" }, 404)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.blockchainMembersGet(SUB, RG, MEMBER)).rejects.toThrow("HTTP 404");
    expect(count()).toBe(1);
  });
});

describe("chaos: timeouts", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 20, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("aborted");
  });

  test("a timed-out attempt is retried and can then succeed", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      if (calls > 1) {
        return Promise.resolve(json({ value: [] }));
      }
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.skusList(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("a caller abort stops the request without burning further retries", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")), { once: true });
        setTimeout(() => controller.abort(), 5);
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("caller aborted");
    expect(calls).toBe(1);
  });
});
