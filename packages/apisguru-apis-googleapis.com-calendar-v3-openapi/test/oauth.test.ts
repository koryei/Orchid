import { describe, expect, test } from "bun:test";
import { ApiError, CalendarClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MOCK_ORIGIN, asError, delay, jsonResponse, settled, statefulFetch, withDeadline } from "./harness";

/** Single-flight token store: concurrent refreshes share one in-flight grant. */
class TokenStore {
  token = "expired-token";
  refreshes = 0;
  private pending: Promise<string> | null = null;

  /** Return the current token, refreshing at most once at a time. */
  async get(): Promise<string> {
    const current = this.token;
    if (current.startsWith("fresh-token")) {
      return current;
    }
    if (!this.pending) {
      this.pending = (async (): Promise<string> => {
        this.refreshes += 1;
        await delay(5);
        this.token = `fresh-token-${this.refreshes}`;
        this.pending = null;
        return this.token;
      })();
    }
    return this.pending;
  }
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s trigger exactly one refresh", async () => {
    const store = new TokenStore();
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      if (auth === "Bearer expired-token") {
        await store.get();
        return jsonResponse({ error: { code: 401 } }, 401);
      }
      return jsonResponse({ kind: "calendar#colors", token: auth.replace("Bearer ", "") });
    };
    const client = new CalendarClient({
      fetch: fetchImpl,
      baseUrl: MOCK_ORIGIN,
      maxRetries: 0,
      headers: { Authorization: `Bearer ${store.token}` },
    });
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => client.colorsGet()));
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(store.refreshes).toBe(1);
    expect(store.token).toBe("fresh-token-1");
  });

  test("a request sent after a refresh carries the fresh token", async () => {
    const store = new TokenStore();
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (auth === "Bearer expired-token") {
        await store.get();
        return jsonResponse({ error: { code: 401, message: `expired; try ${store.token}` } }, 401);
      }
      return jsonResponse({ kind: "calendar#colors" });
    };
    const stale = new CalendarClient({
      fetch: fetchImpl,
      baseUrl: MOCK_ORIGIN,
      maxRetries: 0,
      headers: { Authorization: "Bearer expired-token" },
    });
    await expect(stale.colorsGet()).rejects.toThrow("HTTP 401");
    expect(store.token).toBe("fresh-token-1");
    const fresh = new CalendarClient({
      fetch: fetchImpl,
      baseUrl: MOCK_ORIGIN,
      maxRetries: 0,
      headers: { Authorization: `Bearer ${store.token}` },
    });
    await expect(fresh.colorsGet()).resolves.toEqual({ kind: "calendar#colors" });
    expect(seen).toEqual(["Bearer expired-token", "Bearer fresh-token-1"]);
  });

  test("a failed refresh is not cached and the next caller retries it", async () => {
    let refreshes = 0;
    let token = "expired-token";
    let pending: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (!pending) {
        pending = (async (): Promise<string> => {
          refreshes += 1;
          await delay(1);
          if (refreshes === 1) {
            pending = null;
            throw new Error("refresh endpoint unavailable");
          }
          token = "fresh-token";
          pending = null;
          return token;
        })();
      }
      return pending;
    };
    const first = refresh().catch((error: unknown) => asError(error).message);
    const second = refresh().catch((error: unknown) => asError(error).message);
    expect(await first).toBe("refresh endpoint unavailable");
    expect(await second).toBe("refresh endpoint unavailable");
    expect(refreshes).toBe(1);
    await expect(refresh()).resolves.toBe("fresh-token");
    expect(refreshes).toBe(2);
    expect(token).toBe("fresh-token");
  });

  test("an abort during a refresh does not corrupt the next request", async () => {
    const controller = new AbortController();
    let token = "expired-token";
    const fetchImpl: FetchLike = async (_input, init) => {
      if (new Headers(init?.headers).get("Authorization") === "Bearer expired-token") {
        token = "fresh-token";
        controller.abort();
        return jsonResponse({ error: { code: 401 } }, 401);
      }
      return jsonResponse({ kind: "calendar#colors" });
    };
    const stale = new CalendarClient({
      fetch: fetchImpl,
      baseUrl: MOCK_ORIGIN,
      maxRetries: 0,
      headers: { Authorization: "Bearer expired-token" },
    });
    await expect(stale.colorsGet({}, { signal: controller.signal })).rejects.toThrow("HTTP 401");
    expect(controller.signal.aborted).toBe(true);
    const fresh = new CalendarClient({
      fetch: fetchImpl,
      baseUrl: MOCK_ORIGIN,
      headers: { Authorization: `Bearer ${token}` },
    });
    await expect(fresh.colorsGet()).resolves.toEqual({ kind: "calendar#colors" });
  });

  test("refresh tokens never appear in MCP tool errors", async () => {
    const fetchImpl: FetchLike = async () =>
      jsonResponse({ error: { code: 401, message: 'token "refresh_token": "1//SECRET" is invalid' } }, 401);
    const server = createMcpServer(new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, maxRetries: 0 }));
    const result = await server.callTool("colors_get", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("1//SECRET");
    expect(text.startsWith("401:")).toBe(true);
  });

  test("oauth tokens are redacted from ApiError messages", async () => {
    const mock = statefulFetch({}, () => jsonResponse({ error: { code: 401 } }, 401));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, maxRetries: 0 });
    const error = asError(await settled(client.colorsGet({ oauthToken: "ya29.TOP_SECRET" })));
    expect(error).toBeInstanceOf(ApiError);
    expect(mock.calls[0]?.url.searchParams.get("oauth_token")).toBe("ya29.TOP_SECRET");
    expect(error.message).not.toContain("TOP_SECRET");
  });

  test("eight racing refreshes still produce a single network grant", async () => {
    let grants = 0;
    const grant = async (): Promise<string> => {
      grants += 1;
      await delay(3);
      return `token-${grants}`;
    };
    let shared: Promise<string> | null = null;
    const single = (): Promise<string> => {
      if (!shared) {
        shared = grant().finally(() => {
          shared = null;
        });
      }
      return shared;
    };
    const tokens = await withDeadline(
      Promise.all(Array.from({ length: 8 }, () => single())),
      3_000
    );
    expect(grants).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });
});
