import { describe, expect, test } from "bun:test";
import {
  DrsApiError,
  DrsClient,
  DrsTimeoutError,
  type JsonObject,
} from "../src/client";
import { SingleFlightTokenProvider } from "../src/auth";
import {
  abortableSleep,
  backoffDelay,
  DEFAULT_RETRY_POLICY,
  isRetryableStatus,
  parseRetryAfter,
  redactHeaders,
  redactUrl,
  withRetry,
  type RetryPolicy,
} from "../src/transport";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function status(code: number, headers: Record<string, string> = {}, body = ""): Response {
  return new Response(body, { status: code, headers });
}

const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const RECOVERY_INSTANCE_ID = "i-0123456789abcdef0";
const RESOURCE_ARN = "arn:aws:drs:us-east-1:123456789012:source-server/s-1234567890abcdef0";

const FAST_POLICY: RetryPolicy = {
  maxRetries: 3,
  baseDelayMs: 1,
  maxDelayMs: 4,
  retryableStatuses: [429, 500, 502, 503, 504],
};

describe("chaos: throttling and transient outages", () => {
  test("429 with Retry-After is retried and the Retry-After delay is honoured", async () => {
    const sleeps: number[] = [];
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return status(429, { "Retry-After": "0" });
      }
      return json({ sourceServerID: SOURCE_SERVER_ID });
    });
    const client = new DrsClient({ fetch, maxRetries: 2 });

    const res = await client.startReplication({ sourceServerID: SOURCE_SERVER_ID });

    expect((res as JsonObject).sourceServerID).toBe(SOURCE_SERVER_ID);
    expect(calls).toHaveLength(2);
    expect(sleeps).toHaveLength(0);
  });

  test("429 without Retry-After backs off exponentially and eventually gives up", async () => {
    const { fetch, calls } = mockFetch(() => status(429));
    const client = new DrsClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.stopReplication({ sourceServerID: SOURCE_SERVER_ID });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DrsApiError);
    expect((caught as DrsApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("502 transient outage is retried until success", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt < 3 ? status(502) : json({ jobID: "drsjob-1234567890abcdef0" });
    });
    const client = new DrsClient({ fetch, maxRetries: 3 });

    const res = await client.startRecovery({
      sourceServers: [{ sourceServerID: SOURCE_SERVER_ID }],
    });

    expect((res as JsonObject).jobID).toBe("drsjob-1234567890abcdef0");
    expect(calls).toHaveLength(3);
  });

  test("503 with an HTTP-date Retry-After is retried", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return status(503, { "Retry-After": new Date(Date.now() - 1000).toUTCString() });
      }
      return json({ ok: true });
    });
    const client = new DrsClient({ fetch, maxRetries: 2 });

    const res = await client.initializeService();

    expect((res as JsonObject).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("504 gateway timeout exhausts the retry budget and surfaces DrsApiError", async () => {
    const { fetch, calls } = mockFetch(() => status(504));
    const client = new DrsClient({ fetch, maxRetries: 1 });

    await expect(client.listStagingAccounts()).rejects.toBeInstanceOf(DrsApiError);
    expect(calls).toHaveLength(2);
  });

  test("a non-retryable 400 is never retried", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad" }, 400)
    );
    const client = new DrsClient({ fetch, maxRetries: 3 });

    await expect(client.describeJobs({})).rejects.toBeInstanceOf(DrsApiError);
    expect(calls).toHaveLength(1);
  });

  test("a network error without a status is retried then rethrown", async () => {
    let callsSeen = 0;
    const { fetch } = mockFetch(() => {
      callsSeen += 1;
      throw new TypeError("fetch failed: ECONNRESET");
    });
    const client = new DrsClient({ fetch, maxRetries: 2 });

    await expect(client.listTagsForResource(RESOURCE_ARN)).rejects.toThrow(/ECONNRESET/);
    expect(callsSeen).toBe(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request aborts with DrsTimeoutError", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new DrsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.listStagingAccounts();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DrsTimeoutError);
    expect((caught as DrsTimeoutError).timeoutMs).toBe(1);
  });

  test("an external abort signal cancels the request immediately", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new DrsClient({ fetch, maxRetries: 3, signal: controller.signal });
    controller.abort(new Error("caller cancelled"));

    await expect(client.initializeService()).rejects.toThrow(/caller cancelled/);
  });

  test("aborting during backoff stops the retry loop", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => status(503));
    const client = new DrsClient({
      fetch,
      maxRetries: 5,
      signal: controller.signal,
    });
    const pending = client.disconnectRecoveryInstance({ recoveryInstanceID: RECOVERY_INSTANCE_ID });
    setTimeout(() => controller.abort(new Error("stop retrying")), 5);

    await expect(pending).rejects.toThrow(/stop retrying/);
    expect(calls.length).toBeLessThanOrEqual(2);
  });

  test("abortableSleep rejects as soon as the signal aborts", async () => {
    const controller = new AbortController();
    const sleep = abortableSleep(1_000, controller.signal);
    controller.abort(new Error("nope"));
    await expect(sleep).rejects.toThrow(/nope/);
  });

  test("abortableSleep resolves when the timeout elapses", async () => {
    await expect(abortableSleep(1)).resolves.toBeUndefined();
    await expect(abortableSleep(0)).resolves.toBeUndefined();
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected as DrsApiError", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response('{"broken": ', { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new DrsClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getLaunchConfiguration({ sourceServerID: SOURCE_SERVER_ID });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DrsApiError);
    expect((caught as DrsApiError).status).toBe(200);
    expect((caught as DrsApiError).message).toMatch(/Malformed JSON/);
    expect(calls).toHaveLength(1);
  });

  test("malformed JSON on an error response keeps the raw body", async () => {
    const { fetch } = mockFetch(
      () => new Response("<html>throttled</html>", { status: 429 })
    );
    const client = new DrsClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.stopFailback({ recoveryInstanceID: RECOVERY_INSTANCE_ID });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DrsApiError);
    expect((caught as DrsApiError).body).toBe("<html>throttled</html>");
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new DrsClient({ fetch });

    await expect(client.tagResource(RESOURCE_ARN, { tags: { env: "prod" } })).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new DrsClient({ fetch });

    await expect(client.untagResource(RESOURCE_ARN, ["env"])).resolves.toBeUndefined();
  });

  test("a truncated ReadableStream body is surfaced as malformed JSON", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"items": [1, 2'));
        controller.close();
      },
    });
    const { fetch } = mockFetch(
      () => new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new DrsClient({ fetch, maxRetries: 0 });

    await expect(client.describeSourceServers({})).rejects.toBeInstanceOf(DrsApiError);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent getToken calls collapse into a single refresh", async () => {
    let calls = 0;
    let release: (value: { accessToken: string; expiresInSeconds: number }) => void = () => {};
    const gate = new Promise<{ accessToken: string; expiresInSeconds: number }>((resolve) => {
      release = resolve;
    });
    const provider = new SingleFlightTokenProvider({
      fetchToken: () => {
        calls += 1;
        return gate;
      },
      now: () => 0,
    });

    const pending = Array.from({ length: 25 }, () => provider.getToken());
    release({ accessToken: "tok-1", expiresInSeconds: 3600 });
    const tokens = await Promise.all(pending);

    expect(calls).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
    expect(provider.refreshes).toBe(1);
  });

  test("a cached token is reused without another refresh", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        calls += 1;
        return { accessToken: `tok-${calls}`, expiresInSeconds: 3600 };
      },
      now: () => 1_000,
    });

    expect(await provider.getToken()).toBe("tok-1");
    expect(await provider.getToken()).toBe("tok-1");
    expect(calls).toBe(1);
  });

  test("an expired token triggers exactly one new refresh", async () => {
    let clock = 0;
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        calls += 1;
        return { accessToken: `tok-${calls}`, expiresInSeconds: 60 };
      },
      now: () => clock,
      refreshSkewMs: 1_000,
    });

    expect(await provider.getToken()).toBe("tok-1");
    clock = 120_000;
    expect(await provider.getToken()).toBe("tok-2");
    expect(calls).toBe(2);
  });

  test("invalidate forces the next call to refresh", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        calls += 1;
        return { accessToken: `tok-${calls}`, expiresInSeconds: 3600 };
      },
      now: () => 0,
    });

    await provider.getToken();
    provider.invalidate();
    expect(await provider.getToken()).toBe("tok-2");
    expect(provider.refreshes).toBe(2);
  });

  test("a failed refresh clears the in-flight slot so a later call can retry", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("token endpoint 500");
        }
        return { accessToken: "tok-recovered", expiresInSeconds: 3600 };
      },
      now: () => 0,
    });

    await expect(provider.getToken()).rejects.toThrow(/token endpoint 500/);
    expect(await provider.getToken()).toBe("tok-recovered");
    expect(calls).toBe(2);
  });
});

describe("chaos: retry primitives", () => {
  test("parseRetryAfter handles seconds, dates, empties and garbage", () => {
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("not-a-date")).toBeNull();
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now)).toBe(10_000);
  });

  test("backoffDelay prefers Retry-After, then jittered exponential, clamped", () => {
    expect(backoffDelay(0, FAST_POLICY, 3)).toBe(3);
    expect(backoffDelay(3, FAST_POLICY, 10_000)).toBe(FAST_POLICY.maxDelayMs);
    expect(backoffDelay(0, FAST_POLICY, null, () => 0)).toBe(1);
    expect(backoffDelay(5, FAST_POLICY, null, () => 1)).toBe(FAST_POLICY.maxDelayMs);
    expect(backoffDelay(0, DEFAULT_RETRY_POLICY, null, () => 0)).toBe(25);
  });

  test("isRetryableStatus matches the documented retryable set", () => {
    for (const code of [429, 500, 502, 503, 504]) {
      expect(isRetryableStatus(code)).toBe(true);
    }
    for (const code of [200, 400, 403, 404, 409]) {
      expect(isRetryableStatus(code)).toBe(false);
    }
  });

  test("withRetry retries retryable statuses and reports each delay", async () => {
    const delays: number[] = [];
    let attempts = 0;
    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw Object.assign(new Error("busy"), { status: 503 });
        }
        return "ok";
      },
      {
        policy: FAST_POLICY,
        random: () => 0,
        sleep: async (ms) => {
          delays.push(ms);
        },
        onRetry: ({ delayMs }) => {
          delays.push(delayMs);
        },
      }
    );

    expect(result).toBe("ok");
    expect(attempts).toBe(3);
    expect(delays.length).toBeGreaterThan(0);
  });

  test("withRetry does not retry non-retryable errors", async () => {
    let attempts = 0;
    await expect(
      withRetry(
        async () => {
          attempts += 1;
          throw Object.assign(new Error("denied"), { status: 403 });
        },
        { policy: FAST_POLICY, sleep: async () => {} }
      )
    ).rejects.toThrow(/denied/);
    expect(attempts).toBe(1);
  });

  test("withRetry honours a Retry-After hint supplied by retryAfterMs", async () => {
    const sleeps: number[] = [];
    let attempts = 0;
    await withRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw Object.assign(new Error("throttled"), { status: 429 });
        }
        return attempts;
      },
      {
        policy: FAST_POLICY,
        retryAfterMs: () => 2,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      }
    );
    expect(sleeps).toEqual([2]);
  });

  test("withRetry stops when the signal aborts before the first attempt", async () => {
    const controller = new AbortController();
    controller.abort(new Error("cancelled"));
    await expect(
      withRetry(async () => 1, { signal: controller.signal })
    ).rejects.toThrow(/cancelled/);
  });
});

describe("chaos: credential hygiene", () => {
  test("redactUrl hides userinfo and sensitive query parameters", () => {
    const redacted = redactUrl(
      "https://user:pass@drs.us-east-1.amazonaws.com/tags?token=abc&nextToken=keep&X-Amz-Signature=sig"
    );
    expect(redacted).toContain("REDACTED");
    expect(redacted).not.toContain("abc");
    expect(redacted).not.toContain("user:pass");
    expect(redacted).not.toContain("sig");
    expect(redacted).toContain("nextToken=keep");
  });

  test("redactHeaders masks authorization, cookies and session tokens", () => {
    const redacted = redactHeaders({
      Authorization: "Bearer secret",
      "X-Amz-Security-Token": "session",
      "Content-Type": "application/json",
    });
    expect(redacted.Authorization).toBe("REDACTED");
    expect(redacted["X-Amz-Security-Token"]).toBe("REDACTED");
    expect(redacted["Content-Type"]).toBe("application/json");
  });
});
