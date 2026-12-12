import { describe, expect, test } from "bun:test";
import { createTokenFetch } from "../src/auth";

interface Sent {
  authorization: string | null;
  url: string;
}

/** Fake transport that records headers and answers from a scripted list. */
function scriptedFetch(statuses: number[]): {
  fetch: typeof globalThis.fetch;
  sent: Sent[];
} {
  const sent: Sent[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    sent.push({
      authorization: headers.get("Authorization"),
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
    });
    const status = statuses.shift() ?? 200;
    return new Response(status === 200 ? '{"ok":true}' : '{"message":"unauthorized"}', {
      status,
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, sent };
}

describe("createTokenFetch: token attachment", () => {
  test("attaches the token with a prefix to every request", async () => {
    const { fetch, sent } = scriptedFetch([]);
    let calls = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      headerPrefix: "Bearer ",
      getToken: async () => {
        calls += 1;
        return "t1";
      },
    });

    await tokenFetch("https://example.test/a");
    await tokenFetch("https://example.test/b");

    expect(sent.map((s) => s.authorization)).toEqual(["Bearer t1", "Bearer t1"]);
    expect(calls).toBe(1);
  });

  test("uses a custom header name", async () => {
    const { fetch, sent } = scriptedFetch([]);
    const tokenFetch = createTokenFetch({
      fetch,
      headerName: "X-Api-Token",
      getToken: async () => "abc",
    });
    await tokenFetch("https://example.test/a", { headers: { "X-Api-Token": "stale" } });
    expect(sent[0]?.authorization).toBeNull();
  });
});

describe("createTokenFetch: single-flight refresh races", () => {
  test("concurrent 401s trigger exactly one refresh", async () => {
    const { fetch } = scriptedFetch([401, 401, 401, 401, 401]);
    let refreshes = 0;
    let issued = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      getToken: async (force) => {
        if (force) {
          refreshes += 1;
        }
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `tok-${issued}`;
      },
    });

    const responses = await Promise.all(
      Array.from({ length: 5 }, (_, i) => tokenFetch(`https://example.test/${i}`))
    );

    expect(refreshes).toBe(1);
    expect(responses.every((r) => r.status === 200)).toBe(true);
  });

  test("the refreshed token is reused by the retried requests", async () => {
    const { fetch, sent } = scriptedFetch([401]);
    const tokenFetch = createTokenFetch({
      fetch,
      getToken: async (force) => (force ? "fresh" : "initial"),
    });

    const response = await tokenFetch("https://example.test/x");

    expect(response.status).toBe(200);
    expect(sent.map((s) => s.authorization)).toEqual(["initial", "fresh"]);
  });

  test("a request that joins after the refresh reuses the new token", async () => {
    const { fetch, sent } = scriptedFetch([401, 401]);
    let issued = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      getToken: async () => {
        issued += 1;
        return `tok-${issued}`;
      },
    });

    const first = tokenFetch("https://example.test/1");
    const second = tokenFetch("https://example.test/2");
    await Promise.all([first, second]);

    expect(issued).toBe(2);
    expect(sent.filter((s) => s.authorization === "tok-2").length).toBeGreaterThanOrEqual(1);
  });

  test("no refresh happens when every response succeeds", async () => {
    const { fetch } = scriptedFetch([200, 200]);
    let refreshes = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      getToken: async (force) => {
        if (force) {
          refreshes += 1;
        }
        return "stable";
      },
    });
    await tokenFetch("https://example.test/a");
    await tokenFetch("https://example.test/b");
    expect(refreshes).toBe(0);
  });

  test("gives up after the configured refresh attempts", async () => {
    const { fetch, sent } = scriptedFetch([401, 401, 401]);
    let refreshes = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      maxRefreshAttempts: 1,
      getToken: async (force) => {
        if (force) {
          refreshes += 1;
        }
        return `t${refreshes}`;
      },
    });

    const response = await tokenFetch("https://example.test/x");

    expect(response.status).toBe(401);
    expect(refreshes).toBe(1);
    expect(sent).toHaveLength(2);
  });

  test("allows two refresh rounds when configured", async () => {
    const { fetch } = scriptedFetch([401, 401]);
    let refreshes = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      maxRefreshAttempts: 2,
      getToken: async (force) => {
        if (force) {
          refreshes += 1;
        }
        return `t${refreshes}`;
      },
    });

    const response = await tokenFetch("https://example.test/x");

    expect(response.status).toBe(200);
    expect(refreshes).toBe(2);
  });

  test("a failed refresh rejects every waiting request and is retried later", async () => {
    const { fetch } = scriptedFetch([]);
    let attempts = 0;
    const tokenFetch = createTokenFetch({
      fetch,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint down");
        }
        return "recovered";
      },
    });

    await expect(tokenFetch("https://example.test/a")).rejects.toThrow(/token endpoint down/);
    const response = await tokenFetch("https://example.test/b");
    expect(response.status).toBe(200);
    expect(attempts).toBe(2);
  });
});
