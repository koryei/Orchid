import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type TopicSharedAccessKeys,
} from "../src/client";

type Behaviour = (call: number, init: RequestInit | undefined) => Response | Promise<Response>;

interface Script {
  fetch: FetchLike;
  calls: number[];
}

/**
 * Stateful mock transport: each request consumes the next scripted behaviour,
 * the last behaviour repeats, and every call is recorded so tests can assert
 * exactly how many attempts the client made.
 */
function scripted(...steps: Behaviour[]): Script {
  const calls: number[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    calls.push(calls.length + 1);
    const index = Math.min(calls.length - 1, steps.length - 1);
    const step = steps[index];
    if (step === undefined) {
      throw new Error("no scripted behaviour");
    }
    return step(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";
const LIST_KEYS =
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys";
const KEYS: TopicSharedAccessKeys = { key1: "first-key", key2: "second-key" };
const KEYS_PARAMS = { subscriptionId: "s", resourceGroupName: "rg", topicName: "t" };

function fastClient(fetch: FetchLike, overrides: { maxRetries?: number; maxDelayMs?: number } = {}) {
  return new OrchidClient({
    fetch,
    baseDelayMs: 1,
    maxDelayMs: overrides.maxDelayMs ?? 5,
    maxRetries: overrides.maxRetries ?? 2,
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const script = scripted(
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" }),
      () => json(KEYS)
    );
    const result = await fastClient(script.fetch).request<TopicSharedAccessKeys>(
      LIST_KEYS,
      KEYS_PARAMS
    );
    expect(result).toEqual(KEYS);
    expect(script.calls).toHaveLength(2);
  });

  test("429 with a huge Retry-After is capped by maxDelayMs", async () => {
    const script = scripted(
      () => json({ message: "slow down" }, 429, { "Retry-After": "3600" }),
      () => json(KEYS)
    );
    const started = Date.now();
    await fastClient(script.fetch, { maxDelayMs: 5 }).request(LIST_KEYS, KEYS_PARAMS);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(script.calls).toHaveLength(2);
  });

  test("429 with a non-numeric Retry-After falls back to exponential backoff", async () => {
    const script = scripted(
      () => json({}, 429, { "Retry-After": "later" }),
      () => json(KEYS)
    );
    const result = await fastClient(script.fetch).request<TopicSharedAccessKeys>(
      LIST_KEYS,
      KEYS_PARAMS
    );
    expect(result).toEqual(KEYS);
    expect(script.calls).toHaveLength(2);
  });

  test("429 surfaces ApiError once retries are exhausted", async () => {
    const script = scripted(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const error = await fastClient(script.fetch, { maxRetries: 2 })
      .request(OPERATIONS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(script.calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried then succeeds", async () => {
    const script = scripted(
      () => text("bad gateway", 502),
      () => json({ value: [] })
    );
    const result = await fastClient(script.fetch).request<{ value: unknown[] }>(OPERATIONS);
    expect(result).toEqual({ value: [] });
    expect(script.calls).toHaveLength(2);
  });

  test("503 is retried then succeeds", async () => {
    const script = scripted(
      () => text("unavailable", 503),
      () => json(KEYS)
    );
    const result = await fastClient(script.fetch).request<TopicSharedAccessKeys>(
      LIST_KEYS,
      KEYS_PARAMS
    );
    expect(result).toEqual(KEYS);
    expect(script.calls).toHaveLength(2);
  });

  test("504 is retried then succeeds", async () => {
    const script = scripted(
      () => text("gateway timeout", 504),
      () => json({ value: [{ name: "Microsoft.EventGrid/topics/write" }] })
    );
    const result = await fastClient(script.fetch).request<{ value: { name: string }[] }>(
      OPERATIONS
    );
    expect(result.value[0]?.name).toBe("Microsoft.EventGrid/topics/write");
    expect(script.calls).toHaveLength(2);
  });

  test("504 surfaces ApiError with the text body when retries run out", async () => {
    const script = scripted(() => text("gateway timeout", 504));
    const error = await fastClient(script.fetch, { maxRetries: 1 })
      .request(OPERATIONS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("gateway timeout");
    }
    expect(script.calls).toHaveLength(2);
  });

  test("network failures are retried then succeed", async () => {
    const script = scripted(
      () => {
        throw new Error("ECONNRESET");
      },
      () => json(KEYS)
    );
    const result = await fastClient(script.fetch).request<TopicSharedAccessKeys>(
      LIST_KEYS,
      KEYS_PARAMS
    );
    expect(result).toEqual(KEYS);
    expect(script.calls).toHaveLength(2);
  });

  test("network failures surface a redacted error when retries run out", async () => {
    const script = scripted(() => {
      throw new Error("socket hang up");
    });
    const error = await fastClient(script.fetch, { maxRetries: 0 })
      .request(OPERATIONS)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("socket hang up");
      expect(error.message).toContain(OPERATIONS);
    }
    expect(script.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const script = scripted((_call, init) => hang(init));
    const client = new OrchidClient({ fetch: script.fetch, timeoutMs: 20, maxRetries: 0 });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out after 20ms");
    }
    expect(script.calls).toHaveLength(1);
  });

  test("a timeout is retried and the following attempt succeeds", async () => {
    const script = scripted(
      (_call, init) => hang(init),
      () => json(KEYS)
    );
    const client = new OrchidClient({
      fetch: script.fetch,
      timeoutMs: 20,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const result = await client.request<TopicSharedAccessKeys>(LIST_KEYS, KEYS_PARAMS);
    expect(result).toEqual(KEYS);
    expect(script.calls).toHaveLength(2);
  });

  test("an already aborted caller signal rejects the request", async () => {
    const script = scripted((_call, init) => hang(init));
    const controller = new AbortController();
    controller.abort();
    const error = await fastClient(script.fetch, { maxRetries: 0 })
      .request(OPERATIONS, {}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted");
    }
  });

  test("aborting mid-flight rejects with an abort error and is not retried", async () => {
    const script = scripted((_call, init) => hang(init));
    const controller = new AbortController();
    const pending = fastClient(script.fetch, { maxRetries: 2 }).request(
      OPERATIONS,
      {},
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted");
    }
    expect(script.calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    const script = scripted(() => new Response("{not-json", { status: 200 }));
    const error = await fastClient(script.fetch, { maxRetries: 0 })
      .request(OPERATIONS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const script = scripted(() => new Response("<html>boom</html>", { status: 500 }));
    const error = await fastClient(script.fetch, { maxRetries: 0 })
      .request(OPERATIONS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const script = scripted(() => new Response(null, { status: 204 }));
    const result = await fastClient(script.fetch).request<undefined>(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId: "s", resourceGroupName: "rg", topicName: "t" }
    );
    expect(result).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const script = scripted(() => new Response("", { status: 200 }));
    const result = await fastClient(script.fetch).request<undefined>(OPERATIONS);
    expect(result).toBeUndefined();
  });

  test("an empty 500 body produces ApiError with an undefined body", async () => {
    const script = scripted(() => new Response("", { status: 500 }));
    const error = await fastClient(script.fetch, { maxRetries: 0 })
      .request(OPERATIONS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBeUndefined();
    }
  });

  test("stateful mock: one topic fails, the next succeeds", async () => {
    const script = scripted(
      () => json({ message: "topic not found" }, 404),
      () => json(KEYS)
    );
    const client = fastClient(script.fetch);
    await expect(client.request(LIST_KEYS, KEYS_PARAMS)).rejects.toThrow("HTTP 404");
    await expect(client.request(LIST_KEYS, KEYS_PARAMS)).resolves.toEqual(KEYS);
    expect(script.calls).toHaveLength(2);
  });

  test("the access token is redacted from surfaced errors", async () => {
    const script = scripted(() => text("denied", 403));
    const client = new OrchidClient({
      fetch: script.fetch,
      accessToken: "secret-token-value",
      maxRetries: 0,
    });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("secret-token-value");
      expect(error.message).toContain("HTTP 403");
    }
  });
});
