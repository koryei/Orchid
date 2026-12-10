import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  createClient,
  type FetchLike,
  type RawResponse,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { TokenProvider, createTokenProvider, type TokenSet } from "../src/token-provider";

interface Call {
  url: URL;
  method: string;
  signal: AbortSignal | undefined;
}

function chaosFetch(
  handler: (call: Call, index: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      signal: init?.signal ?? undefined,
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

function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds before retrying a 429", async () => {
    const started = Date.now();
    const { fetch, calls } = chaosFetch((_call, index) =>
      index === 0 ? json({ message: "rate limited" }, 429, { "Retry-After": "1" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("getV3Version")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("backs off exponentially without Retry-After and eventually succeeds", async () => {
    const { fetch, calls } = chaosFetch((_call, index) =>
      index < 2 ? json({ message: "slow down" }, 429) : json([{ id: 3 }])
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 2 });
    await expect(client.call("getV3Projects")).resolves.toEqual([{ id: 3 }]);
    expect(calls).toHaveLength(3);
  });

  test("gives up after exhausting retries and reports the 429 status", async () => {
    const { fetch, calls } = chaosFetch(() => json({ message: "rate limited" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.call("getV3Todos").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "rate limited" });
    }
    expect(calls).toHaveLength(3);
  });

  test("clamps a hostile Retry-After header to maxDelayMs", async () => {
    const started = Date.now();
    const { fetch } = chaosFetch(() => json({ message: "slow" }, 429, { "Retry-After": "86400" }));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxDelayMs: 20 });
    const error = await client.call("getV3Todos").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("treats a non-numeric Retry-After as absent", async () => {
    const { fetch, calls } = chaosFetch((_call, index) =>
      index === 0
        ? json({ message: "slow" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json({ ok: 1 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("getV3Version")).resolves.toEqual({ ok: 1 });
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    const { fetch, calls } = chaosFetch((_call, index) => (index === 0 ? empty(502) : json({ uptime: 1 })));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("getV3SidekiqJobStats")).resolves.toEqual({ uptime: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then succeeds", async () => {
    const { fetch, calls } = chaosFetch((_call, index) => (index === 0 ? empty(503) : json([{ id: 1 }])));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("getV3Runners")).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 504 then succeeds", async () => {
    const { fetch, calls } = chaosFetch((_call, index) => (index === 0 ? empty(504) : json({ ok: true })));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("getV3User")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a persistent 503 after retries are exhausted", async () => {
    const { fetch, calls } = chaosFetch(() => empty(503));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.call("getV3User").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBeUndefined();
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 400 client error", async () => {
    const { fetch, calls } = chaosFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.call("getV3Version")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request with TimeoutError after timeoutMs", async () => {
    const { fetch } = chaosFetch(
      (call) =>
        new Promise<Response>((_resolve, reject) => {
          call.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 0 });
    const error = await client.call("getV3Version").catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timedOut).toBe(true);
      expect(error.message).toContain("timed out after 10ms");
    }
  });

  test("forwards the caller signal and stops retrying once aborted", async () => {
    const { fetch, calls } = chaosFetch(
      (call) =>
        new Promise<Response>((_resolve, reject) => {
          call.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        })
    );
    const controller = new AbortController();
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 3, baseDelayMs: 1 });
    const pending = client.call("getV3Projects", { options: { signal: controller.signal } });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timedOut).toBe(false);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const { fetch, calls } = chaosFetch(() => json({ ok: true }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch });
    const error = await client
      .call("getV3Version", { options: { signal: controller.signal } })
      .catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("retries a transient network failure and then succeeds", async () => {
    const { fetch, calls } = chaosFetch((_call, index) => {
      if (index === 0) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return json({ ok: true });
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("getV3Version")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = chaosFetch(() => new Response('{"id": 1, "name": "trunca', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getV3Projects")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects HTML served with a 200 status", async () => {
    const { fetch } = chaosFetch(
      () =>
        new Response("<html><body>oops</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getV3Version")).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body for malformed JSON on an error status", async () => {
    const { fetch } = chaosFetch(() => new Response("upstream exploded", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.call("getV3Version").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("returns undefined data for an empty 204 response", async () => {
    const { fetch } = chaosFetch(() => empty(204));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const raw: RawResponse = await client.requestRaw("deleteV3TodosId", { path: { id: 1 } });
    expect(raw.status).toBe(204);
    expect(raw.ok).toBe(true);
    expect(raw.text).toBe("");
    expect(raw.data).toBeUndefined();
  });

  test("MCP tool handler serialises an empty 204 payload as null", async () => {
    const { fetch } = chaosFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const deleteTool = tools.find((entry) => entry.operationId === "deleteV3Todos");
    if (!deleteTool) {
      throw new Error("deleteV3Todos tool missing");
    }
    const result = await deleteTool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("chaos: OAuth refresh races", () => {
  const freshToken = (value: string, expiresInMs: number): TokenSet => ({
    accessToken: value,
    refreshToken: `refresh-${value}`,
    expiresAt: Date.now() + expiresInMs,
  });

  test("single-flight: 25 concurrent callers trigger exactly one refresh", async () => {
    const gate = deferred<void>();
    let refreshes = 0;
    const provider = createTokenProvider({
      initial: { accessToken: "expired", refreshToken: "r0", expiresAt: 0 },
      refresh: async () => {
        refreshes += 1;
        await gate.promise;
        return freshToken("fresh", 60_000);
      },
    });
    const waiters = Array.from({ length: 25 }, () => provider.getToken());
    gate.resolve();
    const tokens = await Promise.all(waiters);
    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["fresh"]));
  });

  test("a second burst after expiry performs exactly one more refresh", async () => {
    let now = 1_000;
    let refreshes = 0;
    const provider = new TokenProvider({
      initial: { accessToken: "t0", refreshToken: "r0", expiresAt: 2_000 },
      now: () => now,
      skewMs: 0,
      refresh: async (refreshToken) => {
        refreshes += 1;
        return { accessToken: `t${refreshes}`, refreshToken: `${refreshToken}-next`, expiresAt: now + 1_000 };
      },
    });
    expect(await provider.getToken()).toBe("t0");
    now = 5_000;
    const burst = await Promise.all(Array.from({ length: 10 }, () => provider.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(burst)).toEqual(new Set(["t1"]));
  });

  test("failed refresh rejects every waiter and allows a later retry", async () => {
    let attempts = 0;
    const provider = createTokenProvider({
      initial: { accessToken: "expired", refreshToken: "r0", expiresAt: 0 },
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh endpoint down");
        }
        return freshToken("recovered", 60_000);
      },
    });
    const waiters = Array.from({ length: 5 }, () => provider.getToken());
    const results = await Promise.all(waiters.map((promise) => promise.catch((err: unknown) => err)));
    expect(results.every((result) => result instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    await expect(provider.getToken()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("maxAttempts retries a flaky refresh inside one flight", async () => {
    let attempts = 0;
    const provider = createTokenProvider({
      initial: { accessToken: "expired", refreshToken: "r0", expiresAt: 0 },
      maxAttempts: 3,
      refresh: async () => {
        attempts += 1;
        if (attempts < 3) {
          throw new Error("transient refresh failure");
        }
        return freshToken("eventual", 60_000);
      },
    });
    await expect(provider.getToken()).resolves.toBe("eventual");
    expect(attempts).toBe(3);
  });

  test("rejects an empty access token from the refresh endpoint", async () => {
    const provider = createTokenProvider({
      initial: { accessToken: "expired", refreshToken: "r0", expiresAt: 0 },
      refresh: async () => ({ accessToken: "", expiresAt: Date.now() + 1_000 }),
    });
    await expect(provider.getToken()).rejects.toThrow("empty access token");
  });

  test("invalidate forces one shared refresh for the next burst", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      initial: freshToken("t0", 60_000),
      refresh: async () => {
        refreshes += 1;
        return freshToken(`t${refreshes}`, 60_000);
      },
    });
    expect(await provider.getToken()).toBe("t0");
    provider.invalidate();
    expect(provider.isExpired()).toBe(true);
    const tokens = await Promise.all(Array.from({ length: 12 }, () => provider.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["t1"]));
    expect(provider.snapshot().accessToken).toBe("t1");
  });

  test("refreshed tokens flow into subsequent SDK requests without interleaving", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      initial: { accessToken: "stale", refreshToken: "r0", expiresAt: 0 },
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return freshToken("rotated", 60_000);
      },
    });
    const seen: (string | null)[] = [];
    const { fetch } = chaosFetch((call) => {
      seen.push(call.url.searchParams.get("private_token"));
      return json({ ok: true });
    });
    const client = new OrchidClient({ fetch, tokenQueryParam: "private_token", maxRetries: 0 });
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        const token = await provider.getToken();
        return client.call("getV3Version", { query: { private_token: token } });
      })
    );
    expect(refreshes).toBe(1);
    expect(seen).toHaveLength(8);
    expect(new Set(seen)).toEqual(new Set(["rotated"]));
  });
});

describe("chaos: stateful mock server", () => {
  test("a rolling mock service recovers from a 503 storm and keeps state", async () => {
    const state = { failures: 3, hits: 0 };
    const { fetch, calls } = chaosFetch(() => {
      state.hits += 1;
      if (state.failures > 0) {
        state.failures -= 1;
        return empty(503);
      }
      return json({ hits: state.hits, project: 7 });
    });
    const client = createClient({ fetch, maxRetries: 4, baseDelayMs: 1 });
    const result = await client.call<{ hits: number; project: number }>("getV3ProjectsId", {
      path: { id: 7 },
    });
    expect(result.hits).toBe(4);
    expect(result.project).toBe(7);
    expect(calls).toHaveLength(4);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/projects/7");
  });

  test("alternating 429 and 5xx responses still resolve within the retry budget", async () => {
    const sequence = [429, 502, 503, 504];
    const { fetch, calls } = chaosFetch((_call, index) => {
      const status = sequence[index];
      if (status === undefined) {
        return json({ ok: true });
      }
      return json({ message: `transient ${status}` }, status, { "Retry-After": "0" });
    });
    const client = new OrchidClient({ fetch, maxRetries: 4, baseDelayMs: 1 });
    await expect(client.call("getV3Version")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(5);
  });

  test("stateful MCP server survives a failing tool call and keeps serving", async () => {
    const state = { fail: true };
    const { fetch } = chaosFetch(() => (state.fail ? empty(502) : json({ id: 11, name: "kept" })));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failed = await server.callTool("get_v3_projects_id", { id: 11 });
    expect(failed.isError).toBe(true);
    state.fail = false;
    const succeeded = await server.callTool("get_v3_projects_id", { id: 11 });
    expect(succeeded.isError).toBeUndefined();
    expect(succeeded.content[0]?.text).toBe('{"id":11,"name":"kept"}');
  });

  test("concurrent requests stay isolated when one of them fails", async () => {
    const { fetch } = chaosFetch((call) => {
      const id = call.url.pathname.split("/").pop();
      if (id === "2") {
        return json({ message: "boom" }, 500);
      }
      return json({ id: Number(id) });
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const results = await Promise.all(
      [1, 2, 3].map((id) =>
        client.call<{ id: number }>("getV3ProjectsId", { path: { id } }).catch((err: unknown) => err)
      )
    );
    expect(results[0]).toEqual({ id: 1 });
    expect(results[1] instanceof ApiError).toBe(true);
    expect(results[2]).toEqual({ id: 3 });
  });
});
