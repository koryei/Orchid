import { describe, expect, test } from "bun:test";
import { createAuthenticatedFetch, type AuthFetchOptions } from "../src/auth";
import type { FetchLike } from "../src/client";

interface Seen {
  readonly url: string;
  readonly authorization: string | null;
  readonly attempt: number;
}

function recordingFetch(
  responder: (seen: Seen) => Response | Promise<Response>
): { fetch: FetchLike; seen: Seen[] } {
  const seen: Seen[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const entry: Seen = {
      url: String(input),
      authorization: new Headers(init?.headers).get("Authorization"),
      attempt: seen.length + 1,
    };
    seen.push(entry);
    return responder(entry);
  };
  return { fetch: fetchImpl, seen };
}

function unauthorized(): Response {
  return new Response(JSON.stringify({ error: "invalid_token" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

function ok(token: string | null): Response {
  return new Response(JSON.stringify({ token }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** A refresh handler that resolves after `delay` ms and counts its calls. */
function refreshHandler(delay: number, prefix = "fresh"): { refresh: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    refresh: () => {
      calls += 1;
      const issued = `${prefix}-${calls}`;
      return new Promise((resolve) => {
        setTimeout(() => resolve(issued), delay);
      });
    },
    calls: () => calls,
  };
}

describe("OAuth token refresh races", () => {
  test("concurrent 401s share exactly one refresh", async () => {
    const handler = refreshHandler(30);
    const { fetch } = recordingFetch((seen) => (seen.attempt <= 3 ? unauthorized() : ok(seen.authorization)));
    const auth = createAuthenticatedFetch({ accessToken: "stale-0", refreshToken: handler.refresh, fetch });
    const results = await Promise.all([auth.fetch("https://api.test/a"), auth.fetch("https://api.test/b"), auth.fetch("https://api.test/c")]);
    expect(results.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(handler.calls()).toBe(1);
    expect(auth.refreshCount).toBe(1);
    expect(auth.token).toBe("fresh-1");
  });

  test("the retried request carries the refreshed token", async () => {
    const handler = refreshHandler(5);
    const { fetch, seen } = recordingFetch((entry) => (entry.attempt === 1 ? unauthorized() : ok(entry.authorization)));
    const auth = createAuthenticatedFetch({ accessToken: "stale-0", refreshToken: handler.refresh, fetch });
    const response = await auth.fetch("https://api.test/resource");
    expect(response.status).toBe(200);
    expect(seen[0]?.authorization).toBe("Bearer stale-0");
    expect(seen[1]?.authorization).toBe("Bearer fresh-1");
  });

  test("a later 401 burst triggers exactly one new refresh", async () => {
    const handler = refreshHandler(10);
    const { fetch } = recordingFetch((entry) => (entry.attempt % 2 === 1 ? unauthorized() : ok(entry.authorization)));
    const auth = createAuthenticatedFetch({ accessToken: "stale-0", refreshToken: handler.refresh, fetch });
    await Promise.all([auth.fetch("https://api.test/a"), auth.fetch("https://api.test/b")]);
    expect(handler.calls()).toBe(1);
    await Promise.all([auth.fetch("https://api.test/c"), auth.fetch("https://api.test/d")]);
    expect(handler.calls()).toBe(2);
    expect(auth.token).toBe("fresh-2");
  });

  test("a failed refresh rejects every joined caller and allows a retry", async () => {
    let attempts = 0;
    const refresh = (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        return Promise.reject(new Error("identity endpoint down"));
      }
      return Promise.resolve("recovered");
    };
    const { fetch } = recordingFetch((entry) => (entry.authorization === "Bearer recovered" ? ok(entry.authorization) : unauthorized()));
    const auth = createAuthenticatedFetch({ accessToken: "stale-0", refreshToken: refresh, fetch });
    const failures = await Promise.allSettled([
      auth.fetch("https://api.test/a"),
      auth.fetch("https://api.test/b"),
    ]);
    expect(failures.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    expect(attempts).toBe(1);
    const recovered = await auth.fetch("https://api.test/c");
    expect(recovered.status).toBe(200);
    expect(attempts).toBe(2);
  });

  test("no refresh happens when no handler is configured", async () => {
    const { fetch, seen } = recordingFetch(() => unauthorized());
    const auth = createAuthenticatedFetch({ accessToken: "stale-0", fetch });
    const response = await auth.fetch("https://api.test/a");
    expect(response.status).toBe(401);
    expect(seen).toHaveLength(1);
    expect(auth.refreshCount).toBe(0);
  });

  test("a 401 does not discard a non-401 error response", async () => {
    const handler = refreshHandler(1);
    const { fetch } = recordingFetch(() => new Response("down", { status: 503 }));
    const auth = createAuthenticatedFetch({ accessToken: "stale-0", refreshToken: handler.refresh, fetch });
    const response = await auth.fetch("https://api.test/a");
    expect(response.status).toBe(503);
    expect(handler.calls()).toBe(0);
  });

  test("manual refresh is also single-flight", async () => {
    const handler = refreshHandler(20);
    const options: AuthFetchOptions = {
      accessToken: "stale-0",
      refreshToken: handler.refresh,
      fetch: (input) => Promise.resolve(ok(String(input))),
    };
    const auth = createAuthenticatedFetch(options);
    const tokens = await Promise.all([auth.refresh(), auth.refresh(), auth.refresh()]);
    expect(new Set(tokens).size).toBe(1);
    expect(handler.calls()).toBe(1);
  });

  test("a custom header name is honoured", async () => {
    const handler = refreshHandler(1);
    const seenHeaders: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const value = new Headers(init?.headers).get("X-Api-Key");
      seenHeaders.push(value);
      return value === "Bearer fresh-1" ? ok(value) : unauthorized();
    };
    const auth = createAuthenticatedFetch({
      accessToken: "stale-0",
      refreshToken: handler.refresh,
      fetch: fetchImpl,
      headerName: "X-Api-Key",
    });
    const response = await auth.fetch("https://api.test/a");
    expect(response.status).toBe(200);
    expect(seenHeaders).toEqual(["Bearer stale-0", "Bearer fresh-1"]);
  });
});
