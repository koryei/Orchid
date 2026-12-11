import { describe, expect, test } from "bun:test";
import type { FetchLike } from "../src/client";
import { withOAuth, type TokenSource } from "../src/oauth";

function countingSource(tokens: string[]): TokenSource & { calls: number } {
  const source = {
    calls: 0,
    fetchToken: async (): Promise<string> => {
      const token = tokens[Math.min(source.calls, tokens.length - 1)] ?? "token";
      source.calls += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 1);
      });
      return token;
    },
  };
  return source;
}

function recordingFetch(respond: (authorization: string | null, call: number) => Response): {
  fetch: FetchLike;
  authorizations: (string | null)[];
} {
  const authorizations: (string | null)[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    const value = new Headers(init?.headers).get("Authorization");
    authorizations.push(value);
    return respond(value, authorizations.length);
  };
  return { fetch: fetchImpl, authorizations };
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("single-flight OAuth refresh", () => {
  test("concurrent requests share exactly one token fetch", async () => {
    const source = countingSource(["t1"]);
    const { fetch, authorizations } = recordingFetch(() => json({ ok: true }));
    const wrapped = withOAuth(fetch, { tokenSource: source });
    await Promise.all([
      wrapped("http://localhost/a"),
      wrapped("http://localhost/b"),
      wrapped("http://localhost/c"),
      wrapped("http://localhost/d"),
      wrapped("http://localhost/e"),
    ]);
    expect(source.calls).toBe(1);
    expect(authorizations).toEqual(["Bearer t1", "Bearer t1", "Bearer t1", "Bearer t1", "Bearer t1"]);
  });

  test("the token is cached across sequential requests", async () => {
    const source = countingSource(["t1"]);
    const wrapped = withOAuth(recordingFetch(() => json({})).fetch, { tokenSource: source });
    await wrapped("http://localhost/a");
    await wrapped("http://localhost/b");
    expect(source.calls).toBe(1);
  });

  test("a 401 refreshes once and retries with the new token", async () => {
    const source = countingSource(["old", "new"]);
    const { fetch, authorizations } = recordingFetch((auth) => (auth === "Bearer new" ? json({ ok: 1 }) : json({}, 401)));
    const wrapped = withOAuth(fetch, { tokenSource: source });
    const response = await wrapped("http://localhost/a");
    expect(response.status).toBe(200);
    expect(source.calls).toBe(2);
    expect(authorizations).toEqual(["Bearer old", "Bearer new"]);
  });

  test("the refresh count is capped", async () => {
    const source = countingSource(["a", "b", "c", "d", "e"]);
    const { fetch, authorizations } = recordingFetch(() => json({ message: "no" }, 401));
    const wrapped = withOAuth(fetch, { tokenSource: source, maxRefreshes: 2 });
    const response = await wrapped("http://localhost/a");
    expect(response.status).toBe(401);
    expect(authorizations).toHaveLength(3);
    expect(source.calls).toBe(3);
  });

  test("a stale 401 cannot discard a token refreshed by another request", async () => {
    const source = countingSource(["old", "new"]);
    let newTokenSeen = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer new") {
        newTokenSeen += 1;
        return json({ ok: true });
      }
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 2);
      });
      return json({ message: "expired" }, 401);
    };
    const wrapped = withOAuth(fetchImpl, { tokenSource: source, maxRefreshes: 1 });
    const [first, second] = await Promise.all([wrapped("http://localhost/a"), wrapped("http://localhost/b")]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(source.calls).toBe(2);
    expect(newTokenSeen).toBe(2);
  });

  test("a token endpoint failure propagates to the caller", async () => {
    const failing: TokenSource = {
      fetchToken: async () => {
        throw new Error("token endpoint down");
      },
    };
    const wrapped = withOAuth(recordingFetch(() => json({})).fetch, { tokenSource: failing });
    await expect(wrapped("http://localhost/a")).rejects.toThrow("token endpoint down");
  });

  test("a pre-aborted signal never issues a request", async () => {
    const source = countingSource(["t1"]);
    const { fetch, authorizations } = recordingFetch(() => json({}));
    const wrapped = withOAuth(fetch, { tokenSource: source });
    const controller = new AbortController();
    controller.abort();
    await expect(wrapped("http://localhost/a", { signal: controller.signal })).rejects.toThrow();
    expect(authorizations).toHaveLength(0);
    expect(source.calls).toBe(0);
  });

  test("a custom scheme is honoured and CRLF tokens are refused", async () => {
    const source = countingSource(["abc"]);
    const { fetch, authorizations } = recordingFetch(() => json({}));
    const wrapped = withOAuth(fetch, { tokenSource: source, scheme: "Token" });
    await wrapped("http://localhost/a");
    expect(authorizations[0]).toBe("Token abc");

    const hostile = withOAuth(fetch, { tokenSource: countingSource(["a\r\nb"]), scheme: "Token" });
    await expect(hostile("http://localhost/b")).rejects.toThrow("CRLF");
  });
});
