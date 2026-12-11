import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface Call {
  url: URL;
  method: string;
  headers: Headers;
  signal: AbortSignal | null;
}

type Responder = (call: Call, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP server: remembers every call and answers by index. */
function statefulFetch(respond: Responder): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: Call = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      signal: init?.signal ?? null,
    };
    calls.push(call);
    return respond(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const referenceList = [{ id: 1, description: "Policy interests" }];
const memberItem = { value: { id: 1, nameDisplayAs: "A Member" } };

/** Replays a scripted list of responses, repeating the last one when exhausted. */
function sequence(steps: readonly (() => Response)[]): Responder {
  return (_call, index) => {
    const step = steps[Math.min(index - 1, steps.length - 1)];
    if (!step) {
      throw new Error("mock server has no response configured");
    }
    return step();
  };
}

function abortLike(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Fetch that never answers until the request signal aborts (or the timer fires). */
function hang(init: RequestInit | undefined, delayMs = 1_000): Promise<Response> {
  return new Promise<Response>((resolve, reject) => {
    const timer = setTimeout(() => resolve(json({ value: "late" })), delayMs);
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortLike());
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const server = statefulFetch(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": "0.001" }), () => json({ value: "ok" })])
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getMemberSynopsis(1)).resolves.toEqual({ value: "ok" });
    expect(server.calls).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is an HTTP date", async () => {
    const retryAt = new Date(Date.now() + 1_000).toUTCString();
    const server = statefulFetch(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": retryAt }), () => json({ value: "ok" })])
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getMemberSynopsis(2)).resolves.toEqual({ value: "ok" });
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces a parsed ApiError once 429 retries are exhausted", async () => {
    const server = statefulFetch(() => json({ code: 429, message: "quota" }, 429, { "Retry-After": "0.001" }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listPolicyInterests().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429, message: "quota" });
    }
    expect(server.calls).toHaveLength(3);
  });

  test("does not retry a 429 when maxRetries is zero", async () => {
    const server = statefulFetch(() => json({ message: "quota" }, 429));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.getMember(1)).rejects.toThrow("HTTP 429");
    expect(server.calls).toHaveLength(1);
  });

  test("keeps the last retryable error when the budget runs out mid-outage", async () => {
    const server = statefulFetch(
      sequence([() => json({ message: "down" }, 503), () => json({ message: "down" }, 503)])
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getMember(7).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages and network failures", () => {
  test("rides through a 502, 503 and 504 sequence before recovering", async () => {
    const server = statefulFetch(
      sequence([
        () => json({ message: "bad gateway" }, 502),
        () => json({ message: "unavailable" }, 503),
        () => json({ message: "gateway timeout" }, 504),
        () => json({ value: { id: 9 } }),
      ])
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getMember(9)).resolves.toEqual({ value: { id: 9 } });
    expect(server.calls).toHaveLength(4);
  });

  test("does not retry a 500 server error", async () => {
    const server = statefulFetch(() => json({ message: "boom" }, 500));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listPolicyInterests()).rejects.toThrow("HTTP 500");
    expect(server.calls).toHaveLength(1);
  });

  test("retries a dropped connection and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return json(referenceList);
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listPolicyInterests()).resolves.toEqual(referenceList);
    expect(attempts).toBe(2);
  });

  test("surfaces the network error after every retry fails", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("ECONNRESET");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listPolicyInterests()).rejects.toThrow("ECONNRESET");
    expect(attempts).toBe(3);
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("aborts a hanging attempt when the per-attempt timeout fires", async () => {
    const server = statefulFetch((call) => hang({ signal: call.signal ?? undefined }));
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listPolicyInterests()).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.signal?.aborted).toBe(true);
  });

  test("retries after a timeout and recovers on the next attempt", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      return attempts === 1 ? hang(init) : Promise.resolve(json(referenceList));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listPolicyInterests()).resolves.toEqual(referenceList);
    expect(attempts).toBe(2);
  });

  test("forwards a caller abort to the in-flight request", async () => {
    const controller = new AbortController();
    let seen = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      seen += 1;
      setTimeout(() => controller.abort(), 5);
      return hang(init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5_000, maxRetries: 0 });
    await expect(client.listPolicyInterests({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = statefulFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.listPolicyInterests().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps a malformed error body as text instead of throwing", async () => {
    const server = statefulFetch(() => new Response("{oops", { status: 500 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.listPolicyInterests().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("{oops");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const server = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.getMemberSynopsis(3)).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    const server = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.listPolicyInterests()).resolves.toBeUndefined();
  });

  test("passes an empty 204 raw image response through untouched", async () => {
    const server = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const response = await client.getMemberPortrait(11);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  test("strips prototype-polluting keys nested inside arrays", async () => {
    const body = '[{"__proto__":{"polluted":true},"value":1,"constructor":{"prototype":{"x":1}}}]';
    const server = statefulFetch(() => new Response(body, { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const history = await client.getMemberHistory({ ids: [1] });
    expect(history).toHaveLength(1);
    expect(Object.keys(history[0] ?? {})).toEqual(["value"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects a streamed body that exceeds the response limit", async () => {
    const server = statefulFetch(() => new Response("z".repeat(4096), { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, maxResponseBytes: 256, maxRetries: 0 });
    await expect(client.listPolicyInterests()).rejects.toThrow("Response body too large");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("collapses twelve concurrent calls into one token refresh", async () => {
    const server = statefulFetch(() => json(memberItem));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        await delay(5);
        return "tok-single-flight";
      },
    });
    await Promise.all(Array.from({ length: 12 }, (_value, index) => client.getMember(index + 1)));
    expect(refreshes).toBe(1);
    expect(server.calls).toHaveLength(12);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer tok-single-flight");
    }
  });

  test("reuses the cached token for later sequential calls", async () => {
    const server = statefulFetch(() => json(memberItem));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: {
        getToken: async () => {
          refreshes += 1;
          return "tok-cached";
        },
      },
    });
    await client.getMember(1);
    await client.getMember(2);
    await client.getMember(3);
    expect(refreshes).toBe(1);
    expect(server.calls[2]?.headers.get("Authorization")).toBe("Bearer tok-cached");
  });

  test("shares one refresh across retry attempts of the same call", async () => {
    const server = statefulFetch(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": "0.001" }), () => json({ value: "ok" })])
    );
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      accessToken: async () => {
        refreshes += 1;
        return "tok-retry";
      },
    });
    await expect(client.getMemberSynopsis(4)).resolves.toEqual({ value: "ok" });
    expect(refreshes).toBe(1);
    expect(server.calls[1]?.headers.get("Authorization")).toBe("Bearer tok-retry");
  });

  test("does not cache a rejected refresh and lets the next caller retry", async () => {
    const server = statefulFetch(() => json(memberItem));
    let attempts = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh denied");
        }
        return "tok-second";
      },
    });
    await expect(client.getMember(1)).rejects.toThrow("refresh denied");
    await expect(client.getMember(2)).resolves.toEqual(memberItem);
    expect(attempts).toBe(2);
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer tok-second");
  });

  test("rejects every waiter of a shared refresh that fails", async () => {
    const server = statefulFetch(() => json(memberItem));
    let attempts = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        await delay(2);
        throw new Error("refresh denied");
      },
    });
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, (_value, index) => client.getMember(index + 1))
    );
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(server.calls).toHaveLength(0);
  });

  test("rejects an empty token before any request is sent", async () => {
    const server = statefulFetch(() => json(memberItem));
    const client = new OrchidClient({ fetch: server.fetch, accessToken: async () => "", maxRetries: 0 });
    await expect(client.getMember(1)).rejects.toThrow("Invalid access token");
    expect(server.calls).toHaveLength(0);
  });

  test("rejects a token containing control characters before any request is sent", async () => {
    const server = statefulFetch(() => json(memberItem));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => "tok\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.getMember(1)).rejects.toThrow("Invalid access token");
    expect(server.calls).toHaveLength(0);
  });
});
