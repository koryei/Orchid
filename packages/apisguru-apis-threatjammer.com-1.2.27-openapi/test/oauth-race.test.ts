import { afterEach, describe, expect, test } from "bun:test";
import { SingleFlightTokenProvider, createAuthorizedFetch, type TokenState } from "../src/auth";
import { OrchidClient, type FetchLike } from "../src/client";
import { failureOf, jsonReply, startMock, stopAllMocks } from "./chaos-server";

afterEach(async (): Promise<void> => {
  await stopAllMocks();
});

function tokenState(accessToken: string, ttlMs: number, refreshToken?: string): TokenState {
  const state: TokenState = { accessToken, expiresAt: Date.now() + ttlMs };
  return refreshToken === undefined ? state : { ...state, refreshToken };
}

describe("OAuth refresh: single-flight", () => {
  test("twelve concurrent callers trigger exactly one refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return tokenState("tok-single", 60_000);
      },
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => provider.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["tok-single"]));
  });

  test("a failed refresh is shared by waiters and the next call retries", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        if (refreshes === 1) {
          await new Promise((resolve) => setTimeout(resolve, 5));
          throw new Error("token endpoint down");
        }
        return tokenState("tok-after-failure", 60_000);
      },
    });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => failureOf(provider.getToken()))
    );
    expect(refreshes).toBe(1);
    for (const result of results) {
      expect(result instanceof Error && result.message).toBe("token endpoint down");
    }
    await expect(provider.getToken()).resolves.toBe("tok-after-failure");
    expect(refreshes).toBe(2);
  });

  test("a fresh cached token is reused without refreshing", async () => {
    let refreshes = 0;
    let clock = 1_000_000;
    const provider = new SingleFlightTokenProvider({
      now: (): number => clock,
      initial: { accessToken: "cached", expiresAt: clock + 120_000 },
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        return tokenState("refreshed", 120_000);
      },
    });
    expect(await provider.getToken()).toBe("cached");
    clock += 10_000;
    expect(await provider.getToken()).toBe("cached");
    expect(refreshes).toBe(0);
  });

  test("a token inside the expiry skew is refreshed", async () => {
    let refreshes = 0;
    let clock = 1_000_000;
    const provider = new SingleFlightTokenProvider({
      now: (): number => clock,
      skewMs: 30_000,
      initial: { accessToken: "almost-expired", expiresAt: clock + 20_000 },
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        return { accessToken: "renewed", expiresAt: clock + 600_000 };
      },
    });
    expect(provider.isFresh()).toBe(false);
    expect(await provider.getToken()).toBe("renewed");
    expect(refreshes).toBe(1);
    expect(provider.isFresh()).toBe(true);
  });

  test("invalidate forces the next call to refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      initial: { accessToken: "first", expiresAt: Date.now() + 600_000 },
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        return tokenState(`tok-${refreshes}`, 600_000);
      },
    });
    expect(await provider.getToken()).toBe("first");
    provider.invalidate();
    expect(await provider.getToken()).toBe("tok-1");
    expect(refreshes).toBe(1);
  });

  test("the previous token is handed to the refresh function", async () => {
    const seen: (string | undefined)[] = [];
    const provider = new SingleFlightTokenProvider({
      refresh: async (previous: TokenState | undefined): Promise<TokenState> => {
        seen.push(previous?.accessToken);
        return seen.length === 1 ? tokenState("a", 600_000, "refresh-a") : tokenState("b", 600_000, "refresh-b");
      },
    });
    await provider.getToken();
    provider.invalidate();
    await provider.getToken();
    expect(seen).toEqual([undefined, "a"]);
  });

  test("separate providers never share state", async () => {
    const first = new SingleFlightTokenProvider({ refresh: async (): Promise<TokenState> => tokenState("one", 600_000) });
    const second = new SingleFlightTokenProvider({ refresh: async (): Promise<TokenState> => tokenState("two", 600_000) });
    const pair = await Promise.all([first.getToken(), second.getToken()]);
    expect(pair).toEqual(["one", "two"]);
  });
});

describe("OAuth refresh: authorized fetch", () => {
  test("injects the bearer header on every request", async () => {
    const provider = new SingleFlightTokenProvider({
      initial: { accessToken: "tok-abc", expiresAt: Date.now() + 60_000 },
      refresh: async (): Promise<TokenState> => tokenState("unused", 60_000),
    });
    const server = await startMock(() => jsonReply({ ok: true }));
    const client = new OrchidClient({ baseUrl: server.url, fetch: createAuthorizedFetch(provider), maxRetries: 0 });
    await client.queryTokenInfo();
    expect(server.requests[0]?.auth).toBe("Bearer tok-abc");
  });

  test("a 401 response invalidates the cached token", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      initial: { accessToken: "stale", expiresAt: Date.now() + 60_000 },
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        return tokenState("fresh", 60_000);
      },
    });
    const server = await startMock(() => jsonReply({ detail: "expired" }, 401));
    const client = new OrchidClient({ baseUrl: server.url, fetch: createAuthorizedFetch(provider), maxRetries: 0 });
    await failureOf(client.queryTokenInfo());
    expect(provider.isFresh()).toBe(false);
    await client.queryTokenInfo().catch(() => undefined);
    expect(refreshes).toBe(1);
    expect(server.requests[1]?.auth).toBe("Bearer fresh");
  });

  test("the unauthorized hook can be disabled", async () => {
    const provider = new SingleFlightTokenProvider({
      initial: { accessToken: "keeper", expiresAt: Date.now() + 60_000 },
      refresh: async (): Promise<TokenState> => tokenState("other", 60_000),
    });
    const server = await startMock(() => jsonReply({ detail: "nope" }, 401));
    const authorized = createAuthorizedFetch(provider, { invalidateOnUnauthorized: false });
    const client = new OrchidClient({ baseUrl: server.url, fetch: authorized, maxRetries: 0 });
    await failureOf(client.queryTokenInfo());
    expect(provider.isFresh()).toBe(true);
  });

  test("supports a custom header and scheme", async () => {
    const provider = new SingleFlightTokenProvider({
      initial: { accessToken: "raw-token", expiresAt: Date.now() + 60_000 },
      refresh: async (): Promise<TokenState> => tokenState("unused", 60_000),
    });
    const seen: (string | null)[] = [];
    const inner: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("x-api-key"));
      return new Response("{}", { status: 200 });
    };
    const authorized = createAuthorizedFetch(provider, { header: "X-Api-Key", scheme: "Token", fetch: inner });
    await authorized("http://127.0.0.1/v1/token");
    expect(seen).toEqual(["Token raw-token"]);
  });

  test("a token containing CRLF is rejected before it reaches a header", async () => {
    const provider = new SingleFlightTokenProvider({
      refresh: async (): Promise<TokenState> => tokenState("evil\r\nX-Injected: 1", 60_000),
    });
    const authorized = createAuthorizedFetch(provider, {
      fetch: async (): Promise<Response> => new Response("{}", { status: 200 }),
    });
    await expect(authorized("http://127.0.0.1/v1/token")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("a real token endpoint is hit only once for eight concurrent requests", async () => {
    let issued = 0;
    const server = await startMock(async (request) => {
      if (request.path === "/oauth/token") {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return jsonReply({ access_token: `tok-${issued}`, expires_in: 3600 });
      }
      return jsonReply({ auth: request.auth, path: request.path });
    });
    const provider = new SingleFlightTokenProvider({
      refresh: async (): Promise<TokenState> => {
        const response = await fetch(`${server.url}/oauth/token`, { method: "POST" });
        const payload = (await response.json()) as { access_token: string; expires_in: number };
        return { accessToken: payload.access_token, expiresAt: Date.now() + payload.expires_in * 1_000 };
      },
    });
    const client = new OrchidClient({ baseUrl: server.url, fetch: createAuthorizedFetch(provider), maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.call<{ auth: string | null }>("GET /v1/token/activity"))
    );
    expect(issued).toBe(1);
    for (const result of results) {
      expect(result.auth).toBe("Bearer tok-1");
    }
    expect(server.requests.filter((request) => request.path === "/oauth/token")).toHaveLength(1);
  });

  test("requests after expiry refresh exactly once more", async () => {
    let refreshes = 0;
    let clock = 5_000_000;
    const provider = new SingleFlightTokenProvider({
      now: (): number => clock,
      skewMs: 0,
      refresh: async (): Promise<TokenState> => {
        refreshes += 1;
        return { accessToken: `tok-${refreshes}`, expiresAt: clock + 1_000 };
      },
    });
    const server = await startMock(() => jsonReply({ ok: true }));
    const client = new OrchidClient({ baseUrl: server.url, fetch: createAuthorizedFetch(provider), maxRetries: 0 });
    await client.queryTokenInfo();
    clock += 2_000;
    await client.queryTokenInfo();
    expect(refreshes).toBe(2);
    expect(server.requests.map((request) => request.auth)).toEqual(["Bearer tok-1", "Bearer tok-2"]);
  });
});
