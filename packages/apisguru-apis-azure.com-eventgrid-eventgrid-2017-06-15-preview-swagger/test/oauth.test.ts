import { describe, expect, test } from "bun:test";
import { SingleFlightTokenSource, withBearerToken } from "../src/auth";
import { OrchidClient, type FetchLike } from "../src/client";

/** Refresh callback that resolves after a microtask, counting invocations. */
function countingRefresh(tokens: string[] = ["token-1", "token-2", "token-3"]): {
  refresh: () => Promise<string>;
  calls: () => number;
} {
  let calls = 0;
  const refresh = async (): Promise<string> => {
    const index = calls;
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 1));
    return tokens[Math.min(index, tokens.length - 1)] ?? "token-1";
  };
  return { refresh, calls: () => calls };
}

const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("OAuth single-flight refresh", () => {
  test("concurrent callers share exactly one refresh", async () => {
    const { refresh, calls } = countingRefresh();
    const source = new SingleFlightTokenSource(refresh);
    const results = await Promise.all([
      source.getToken(),
      source.getToken(),
      source.getToken(),
      source.getToken(),
      source.getToken(),
    ]);
    expect(results).toEqual(["token-1", "token-1", "token-1", "token-1", "token-1"]);
    expect(calls()).toBe(1);
    expect(source.refreshCount).toBe(1);
  });

  test("a cached token is returned without refreshing", async () => {
    const { refresh, calls } = countingRefresh();
    const source = new SingleFlightTokenSource(refresh);
    expect(source.peek()).toBeNull();
    await source.getToken();
    await source.getToken();
    expect(calls()).toBe(1);
    expect(source.peek()).toBe("token-1");
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });
    const first = await source.getToken().catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    await expect(source.getToken()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("concurrent waiters all observe the same refresh failure", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 1));
      throw new Error("token endpoint down");
    });
    const settled = await Promise.allSettled([
      source.getToken(),
      source.getToken(),
      source.getToken(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("invalidate forces the next caller to refresh", async () => {
    const { refresh, calls } = countingRefresh();
    const source = new SingleFlightTokenSource(refresh);
    const first = await source.getToken();
    source.invalidate(first);
    const second = await source.getToken();
    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
    expect(calls()).toBe(2);
  });

  test("invalidate ignores a stale token value", async () => {
    const { refresh, calls } = countingRefresh();
    const source = new SingleFlightTokenSource(refresh);
    const first = await source.getToken();
    source.invalidate("some-older-token");
    expect(source.peek()).toBe(first);
    expect(calls()).toBe(1);
  });

  test("onToken observes every successful refresh", async () => {
    const seen: string[] = [];
    const source = new SingleFlightTokenSource({
      refresh: async () => "token-x",
      onToken: (token) => {
        seen.push(token);
      },
    });
    await source.getToken();
    expect(seen).toEqual(["token-x"]);
  });

  test("a refreshed token is single-flighted after invalidation racing with callers", async () => {
    const { refresh, calls } = countingRefresh();
    const source = new SingleFlightTokenSource(refresh);
    const token = await source.getToken();
    source.invalidate(token);
    const racing = await Promise.all([source.getToken(), source.getToken(), source.getToken()]);
    expect(racing).toEqual(["token-2", "token-2", "token-2"]);
    expect(calls()).toBe(2);
  });
});

describe("OAuth refresh race over the SDK transport", () => {
  test("a 401 triggers exactly one shared refresh for concurrent requests", async () => {
    const { refresh, calls } = countingRefresh();
    const source = new SingleFlightTokenSource(refresh);
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      await new Promise((resolve) => setTimeout(resolve, 1));
      if (auth === "Bearer token-1") {
        return json({ code: "Unauthorized" }, 401);
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, tokenSource: source });
    const results = await Promise.all([
      client.request(OPERATIONS),
      client.request(OPERATIONS),
      client.request(OPERATIONS),
    ]);
    expect(results).toEqual([{ value: [] }, { value: [] }, { value: [] }]);
    expect(calls()).toBe(2);
  });

  test("the request is replayed with the refreshed token after a 401", async () => {
    const source = new SingleFlightTokenSource(async () => "fresh-token");
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return seen.length === 1 ? json({}, 401) : json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, tokenSource: source });
    await expect(client.request(OPERATIONS)).resolves.toEqual({ ok: true });
    expect(seen).toEqual(["Bearer fresh-token", "Bearer fresh-token"]);
  });

  test("withBearerToken leaves non-401 responses untouched", async () => {
    const source = new SingleFlightTokenSource(async () => "t0ken");
    const fetchImpl: FetchLike = async () => json({}, 500);
    const wrapped = withBearerToken(fetchImpl, source);
    const response = await wrapped("https://management.azure.com/", {});
    expect(response.status).toBe(500);
  });

  test("a token source never leaks the raw token into an error message", async () => {
    const source = new SingleFlightTokenSource(async () => "super-secret-token");
    const fetchImpl: FetchLike = async () => json({ message: "denied" }, 403);
    const client = new OrchidClient({
      fetch: withBearerToken(fetchImpl, source),
      accessToken: "super-secret-token",
      maxRetries: 0,
    });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("super-secret-token");
    }
  });
});
