import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TokenRefresher,
  parseRetryAfter,
  type AuthTokens,
  type FetchLike,
  type UserMe,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ME: UserMe = {
  id: "RGV2aWNlMDAwMDAwMDAwMZ",
  email: "admin@example.com",
  name: "Admin",
  locale: "fr-FR",
};

interface CallRecord {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Step = () => Response | Promise<Response>;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

/** Stateful mock: the n-th call runs the n-th step (last step repeats). */
function scriptedFetch(steps: readonly Step[]): {
  fetch: FetchLike;
  calls: CallRecord[];
} {
  const calls: CallRecord[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = steps[calls.length - 1] ?? steps[steps.length - 1];
    if (!step) {
      throw new Error("scripted fetch exhausted");
    }
    return step();
  };
  return { fetch: fetchImpl, calls };
}

function tokens(access: string, expiresInMs: number, now: number): AuthTokens {
  return {
    accessToken: access,
    refreshToken: `${access}-refresh`,
    accessTokenExpires: new Date(now + expiresInMs).toISOString(),
    refreshTokenExpires: new Date(now + 86_400_000).toISOString(),
  };
}

describe("Retry-After parsing", () => {
  test("accepts delta-seconds", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0.05")).toBe(50);
    expect(parseRetryAfter("0")).toBe(0);
  });

  test("accepts an HTTP-date relative to now", () => {
    const now = Date.parse("2030-01-01T00:00:00Z");
    const at = new Date(now + 7000).toUTCString();
    expect(parseRetryAfter(at, now)).toBe(7000);
  });

  test("clamps a past HTTP-date to zero", () => {
    const now = Date.parse("2030-01-01T00:00:00Z");
    const at = new Date(now - 5000).toUTCString();
    expect(parseRetryAfter(at, now)).toBe(0);
  });

  test("returns null for missing, empty or unparsable values", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("   ")).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });
});

describe("transient outage retries", () => {
  test("429 waits for Retry-After before retrying", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 429, message: "slow down" }, 429, { "Retry-After": "0.05" }),
      () => jsonResponse(ME),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.me()).resolves.toEqual(ME);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("429 without a usable Retry-After falls back to linear backoff", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }),
      () => jsonResponse(ME),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 2 });
    await expect(client.me()).resolves.toEqual(ME);
    expect(calls).toHaveLength(2);
  });

  test("502 gateway failure is retried", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 502, message: "bad gateway" }, 502),
      () => jsonResponse(ME),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.me()).resolves.toEqual(ME);
    expect(calls).toHaveLength(2);
  });

  test("503 service unavailable is retried", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 503, message: "down" }, 503),
      () => jsonResponse([{ id: "p1", name: "Home" }]),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.places()).resolves.toEqual([{ id: "p1", name: "Home" }]);
    expect(calls).toHaveLength(2);
  });

  test("504 gateway timeout is retried", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 504, message: "timeout" }, 504),
      () => jsonResponse(ME),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.me()).resolves.toEqual(ME);
    expect(calls).toHaveLength(2);
  });

  test("exhausted 429 retries surface an ApiError with the parsed body", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 429, message: "slow" }, 429, { "Retry-After": "0" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.me().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429, message: "slow" });
    }
    expect(calls).toHaveLength(3);
  });

  test("network failures are retried before giving up", async () => {
    const { fetch, calls } = scriptedFetch([
      () => Promise.reject(new Error("ECONNRESET")),
      () => jsonResponse(ME),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.me()).resolves.toEqual(ME);
    expect(calls).toHaveLength(2);
  });

  test("exhausted network failures rethrow the transport error", async () => {
    const { fetch, calls } = scriptedFetch([() => Promise.reject(new Error("ECONNREFUSED"))]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.me()).rejects.toThrow("ECONNREFUSED");
    expect(calls).toHaveLength(2);
  });

  test("parallel requests keep independent retry budgets", async () => {
    const seen = new Map<string, number>();
    const fetchImpl: FetchLike = async (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const count = (seen.get(url.pathname) ?? 0) + 1;
      seen.set(url.pathname, count);
      if (url.pathname === "/me") {
        return count === 1 ? jsonResponse({ code: 503, message: "down" }, 503) : jsonResponse(ME);
      }
      if (url.pathname === "/places") {
        return count === 1
          ? jsonResponse({ code: 429, message: "slow" }, 429, { "Retry-After": "0" })
          : jsonResponse([{ id: "p1", name: "Home" }]);
      }
      return jsonResponse({ code: 404, message: "missing" }, 404);
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    const [me, places] = await Promise.all([client.me(), client.places()]);
    expect(me).toEqual(ME);
    expect(places).toEqual([{ id: "p1", name: "Home" }]);
    expect(seen.get("/me")).toBe(2);
    expect(seen.get("/places")).toBe(2);
  });
});

describe("aborts, empty bodies and malformed payloads", () => {
  test("the per-attempt timeout aborts a hanging request", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.me()).rejects.toThrow("aborted by timeout");
  });

  test("the caller signal aborts an in-flight request", async () => {
    const controller = new AbortController();
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")));
      });
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5000, maxRetries: 0 });
    const pending = client.me({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted by caller");
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = scriptedFetch([() => emptyResponse(204)]);
    const client = new OrchidClient({ fetch });
    await expect(client.revoke()).resolves.toBeUndefined();
  });

  test("empty 200 bodies resolve to undefined", async () => {
    const { fetch } = scriptedFetch([() => emptyResponse(200)]);
    const client = new OrchidClient({ fetch });
    await expect(client.deleteProgram("prog-1")).resolves.toBeUndefined();
  });

  test("malformed JSON on a 2xx response is rejected", async () => {
    const { fetch } = scriptedFetch([() => new Response("{not-json", { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.me().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const { fetch, calls } = scriptedFetch([() => new Response("<html>bad gateway</html>", { status: 502 })]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.me().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
    expect(calls).toHaveLength(2);
  });

  test("CRLF sequences in header values are rejected", async () => {
    const { fetch, calls } = scriptedFetch([() => jsonResponse(ME)]);
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1" });
    await expect(client.me()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("single-flight OAuth refresh", () => {
  test("concurrent callers share one refresh exchange", async () => {
    let exchanges = 0;
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => {
        exchanges += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return tokens(`access-${exchanges}`, 3_600_000, now);
      },
      now: () => now,
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => refresher.get()));
    expect(exchanges).toBe(1);
    expect(refresher.refreshCount).toBe(1);
    expect(results.every((entry) => entry.accessToken === "access-1")).toBe(true);
    expect(refresher.accessToken).toBe("access-1");
  });

  test("a failed refresh is shared by waiters and can be retried", async () => {
    let attempts = 0;
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return tokens("access-ok", 3_600_000, now);
      },
      now: () => now,
    });
    const failures = await Promise.all(
      Array.from({ length: 4 }, () => refresher.get().catch((err: unknown) => err))
    );
    expect(attempts).toBe(1);
    expect(failures.every((entry) => entry instanceof Error && entry.message === "refresh failed")).toBe(
      true
    );
    await expect(refresher.get()).resolves.toMatchObject({ accessToken: "access-ok" });
    expect(refresher.refreshCount).toBe(2);
  });

  test("a valid cached token is reused without refreshing", async () => {
    let exchanges = 0;
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => {
        exchanges += 1;
        return tokens("cached", 3_600_000, now);
      },
      now: () => now,
    });
    await refresher.get();
    await refresher.get();
    await refresher.get();
    expect(exchanges).toBe(1);
  });

  test("the expiry skew marks a nearly expired token as expired", async () => {
    let clock = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => tokens("short", 10_000, clock),
      now: () => clock,
      skewMs: 5_000,
    });
    expect(refresher.isExpired()).toBe(true);
    await refresher.get();
    expect(refresher.isExpired()).toBe(false);
    clock += 6_000;
    expect(refresher.isExpired()).toBe(true);
    await refresher.get();
    expect(refresher.refreshCount).toBe(2);
  });

  test("invalidate and force both trigger a new exchange", async () => {
    let exchanges = 0;
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => {
        exchanges += 1;
        return tokens(`access-${exchanges}`, 3_600_000, now);
      },
      now: () => now,
    });
    await refresher.get();
    refresher.invalidate();
    await expect(refresher.get()).resolves.toMatchObject({ accessToken: "access-2" });
    await expect(refresher.get(true)).resolves.toMatchObject({ accessToken: "access-3" });
    expect(exchanges).toBe(3);
  });

  test("onTokens observes every issued pair", async () => {
    const seen: string[] = [];
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => tokens("observed", 3_600_000, now),
      onTokens: (issued) => seen.push(issued.accessToken),
      now: () => now,
    });
    await refresher.get();
    await refresher.get(true);
    expect(seen).toEqual(["observed", "observed"]);
  });
});

describe("MCP server under chaos", () => {
  test("tool handlers retry transient failures", async () => {
    const { fetch, calls } = scriptedFetch([
      () => jsonResponse({ code: 503, message: "down" }, 503),
      () => jsonResponse({ id: "p1", name: "Home" }),
    ]);
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "places_get");
    if (!tool) {
      throw new Error("places_get tool missing");
    }
    const result = await tool.handler({ path: { placeId: "p1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"p1\",\"name\":\"Home\"}");
    expect(calls).toHaveLength(2);
  });

  test("tool handlers report exhausted retries with the HTTP status", async () => {
    const { fetch } = scriptedFetch([
      () => jsonResponse({ code: 429, message: "slow" }, 429, { "Retry-After": "0" }),
    ]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("me_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("strict schemas reject unknown keys and missing path parameters", async () => {
    const { fetch, calls } = scriptedFetch([() => jsonResponse(ME)]);
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "devices_get");
    if (!tool) {
      throw new Error("devices_get tool missing");
    }
    expect((await tool.handler({ path: { deviceId: "d1" }, extra: 1 })).isError).toBe(true);
    expect((await tool.handler({ path: {} })).isError).toBe(true);
    expect((await tool.handler({ path: { deviceId: "d1" } })).isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("tool handlers surface malformed JSON as an error result", async () => {
    const { fetch } = scriptedFetch([() => new Response("{oops", { status: 200 })]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("me_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
