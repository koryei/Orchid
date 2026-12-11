import { describe, expect, test } from "bun:test";
import { OAuthError, OAuthTokenProvider } from "../src/oauth";
import { withServer } from "./mock-server";

const credentials = { clientId: "client", clientSecret: "secret", refreshToken: "refresh-1" };

describe("chaos: OAuth single-flight refresh races", () => {
  test("concurrent callers share exactly one refresh request", async () => {
    await withServer(
      () => ({ status: 200, body: { access_token: "token-a", expires_in: 3600 } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
        });
        const results = await Promise.all(Array.from({ length: 25 }, () => provider.getToken()));
        expect(server.count).toBe(1);
        expect(new Set(results.map((entry) => entry.accessToken)).size).toBe(1);
        expect(results[0]?.accessToken).toBe("token-a");
      }
    );
  });

  test("cached token is reused without another network call", async () => {
    await withServer(
      () => ({ status: 200, body: { access_token: "token-b", expires_in: 3600 } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
        });
        await provider.getToken();
        await provider.getToken();
        await provider.getToken();
        expect(server.count).toBe(1);
        expect(provider.accessToken).toBe("token-b");
        expect(provider.cached).toBe(true);
      }
    );
  });

  test("a second wave after the cache expires refreshes exactly once more", async () => {
    await withServer(
      (_request, index) => ({ status: 200, body: { access_token: `token-${index}`, expires_in: 0 } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
        });
        await provider.getToken();
        expect(provider.cached).toBe(false);
        const wave = await Promise.all(Array.from({ length: 10 }, () => provider.getToken()));
        expect(server.count).toBe(2);
        expect(new Set(wave.map((entry) => entry.accessToken)).size).toBe(1);
      }
    );
  });

  test("429 during refresh honours Retry-After and then succeeds once", async () => {
    await withServer(
      (_request, index) =>
        index === 0
          ? { status: 429, body: {}, headers: { "Retry-After": "0" } }
          : { status: 200, body: { access_token: "token-c", expires_in: 60 } },
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 2,
          baseDelayMs: 1,
        });
        const results = await Promise.all(Array.from({ length: 8 }, () => provider.getToken()));
        expect(server.count).toBe(2);
        expect(results.every((entry) => entry.accessToken === "token-c")).toBe(true);
      }
    );
  });

  test("503 during refresh is retried and concurrent callers still share one chain", async () => {
    await withServer(
      (_request, index) => (index < 2 ? { status: 503, body: {} } : { status: 200, body: { access_token: "token-d" } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 3,
          baseDelayMs: 1,
        });
        const results = await Promise.all(Array.from({ length: 12 }, () => provider.getToken()));
        expect(server.count).toBe(3);
        expect(results.every((entry) => entry.accessToken === "token-d")).toBe(true);
      }
    );
  });

  test("exhausted retries reject every waiting caller with OAuthError", async () => {
    await withServer(
      () => ({ status: 502, body: {} }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 1,
          baseDelayMs: 1,
        });
        const settled = await Promise.all(
          Array.from({ length: 5 }, () =>
            provider.getToken().then(
              () => null,
              (error: unknown) => error
            )
          )
        );
        expect(server.count).toBe(2);
        for (const entry of settled) {
          expect(entry instanceof OAuthError).toBe(true);
          if (entry instanceof OAuthError) {
            expect(entry.status).toBe(502);
          }
        }
      }
    );
  });

  test("a failed refresh does not poison the next attempt", async () => {
    await withServer(
      (_request, index) => (index === 0 ? { status: 500, body: {} } : { status: 200, body: { access_token: "token-e" } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 0,
        });
        await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
        await expect(provider.getToken()).resolves.toMatchObject({ accessToken: "token-e" });
        expect(server.count).toBe(2);
      }
    );
  });

  test("rotated refresh token is stored and reused by the next refresh", async () => {
    await withServer(
      (_request, index) => ({
        status: 200,
        body: { access_token: `access-${index}`, refresh_token: `rotated-${index}`, expires_in: 0 },
      }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
        });
        await provider.getToken();
        expect(provider.currentRefreshToken).toBe("rotated-0");
        await provider.getToken();
        expect(provider.currentRefreshToken).toBe("rotated-1");
        const second = new URLSearchParams(server.requests[1]?.body ?? "");
        expect(second.get("refresh_token")).toBe("rotated-0");
        expect(second.get("grant_type")).toBe("refresh_token");
        expect(second.get("client_id")).toBe("client");
      }
    );
  });

  test("malformed JSON token response raises OAuthError", async () => {
    await withServer(
      () => ({ status: 200, raw: "{not-json" }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 0,
        });
        await expect(provider.getToken()).rejects.toThrow("Malformed JSON token response");
      }
    );
  });

  test("token response without access_token raises OAuthError", async () => {
    await withServer(
      () => ({ status: 200, body: { expires_in: 10 } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 0,
        });
        await expect(provider.getToken()).rejects.toThrow("missing access_token");
      }
    );
  });

  test("empty token response body raises OAuthError", async () => {
    await withServer(
      () => ({ status: 200, raw: "" }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 0,
        });
        await expect(provider.getToken()).rejects.toThrow("Empty token response");
      }
    );
  });

  test("hanging token endpoint is aborted by the attempt timeout", async () => {
    await withServer(
      () => ({ delayMs: 300, status: 200, body: { access_token: "late" } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
          maxRetries: 0,
          timeoutMs: 20,
        });
        const started = Date.now();
        await expect(provider.getToken()).rejects.toBeDefined();
        expect(Date.now() - started).toBeLessThan(250);
      }
    );
  });

  test("forceRefresh bypasses the cache but still collapses concurrent callers", async () => {
    await withServer(
      (_request, index) => ({ status: 200, body: { access_token: `forced-${index}`, expires_in: 3600 } }),
      async (server) => {
        const provider = new OAuthTokenProvider({
          fetch: globalThis.fetch,
          tokenUrl: `${server.baseUrl}/oauth/token`,
          ...credentials,
        });
        await provider.getToken();
        const forced = await Promise.all(
          Array.from({ length: 6 }, () => provider.getToken({ forceRefresh: true }))
        );
        expect(server.count).toBe(2);
        expect(new Set(forced.map((entry) => entry.accessToken)).size).toBe(1);
      }
    );
  });
});
