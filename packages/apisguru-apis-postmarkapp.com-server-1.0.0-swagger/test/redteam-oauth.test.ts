import { describe, expect, test } from "bun:test";
import { OAuthError, OAuthTokenProvider, type TokenProviderOptions } from "../src/oauth";
import { withServer } from "./mock-server";

const SECRET = "client-secret-value";
const REFRESH = "refresh-secret-value";

function provider(tokenUrl: string, overrides: Partial<TokenProviderOptions> = {}): OAuthTokenProvider {
  return new OAuthTokenProvider({
    fetch: globalThis.fetch,
    tokenUrl,
    clientId: "client",
    clientSecret: SECRET,
    refreshToken: REFRESH,
    baseDelayMs: 1,
    ...overrides,
  });
}

describe("redteam: OAuth token leakage and refresh races", () => {
  test("a failing token endpoint redacts the secret and stays single-flight", async () => {
    await withServer(
      () => ({ status: 500, body: {} }),
      async (server) => {
        const oauth = provider(`${server.baseUrl}/oauth/token`, { maxRetries: 0 });
        const settled = await Promise.all(
          Array.from({ length: 10 }, () =>
            oauth.getToken().then(
              () => null,
              (error: unknown) => error
            )
          )
        );
        expect(server.count).toBe(1);
        for (const entry of settled) {
          expect(entry instanceof OAuthError).toBe(true);
          if (entry instanceof OAuthError) {
            expect(entry.message).not.toContain(SECRET);
            expect(entry.message).not.toContain(REFRESH);
            expect(entry.status).toBe(500);
          }
        }
      }
    );
  });

  test("a transport error echoing credentials is redacted", async () => {
    const oauth = new OAuthTokenProvider({
      fetch: async () => {
        throw new Error(`socket closed for ${SECRET} using ${REFRESH}`);
      },
      tokenUrl: "https://auth.postmarkapp.com/token",
      clientId: "client",
      clientSecret: SECRET,
      refreshToken: REFRESH,
      maxRetries: 0,
    });
    const error = await oauth.getToken().catch((err: unknown) => err);
    expect(error instanceof OAuthError).toBe(true);
    if (error instanceof OAuthError) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).not.toContain(REFRESH);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("a malformed token response never echoes the body or the credentials", async () => {
    await withServer(
      () => ({ status: 200, raw: `{oops ${SECRET}` }),
      async (server) => {
        const oauth = provider(`${server.baseUrl}/oauth/token`, { maxRetries: 0 });
        const error = await oauth.getToken().catch((err: unknown) => err);
        expect(error instanceof OAuthError).toBe(true);
        if (error instanceof OAuthError) {
          expect(error.message).toBe("Malformed JSON token response");
          expect(error.message).not.toContain(SECRET);
        }
      }
    );
  });

  test("concurrent forced refreshes share one request and one rotated token", async () => {
    await withServer(
      () => ({
        status: 200,
        body: { access_token: "access-one", refresh_token: "rotated-refresh", expires_in: 3600 },
      }),
      async (server) => {
        const oauth = provider(`${server.baseUrl}/oauth/token`);
        const tokens = await Promise.all(Array.from({ length: 12 }, () => oauth.getToken({ forceRefresh: true })));
        expect(server.count).toBe(1);
        expect(new Set(tokens.map((entry) => entry.accessToken)).size).toBe(1);
        expect(oauth.currentRefreshToken).toBe("rotated-refresh");
        expect(oauth.accessToken).toBe("access-one");
      }
    );
  });

  test("a non-HTTP token endpoint is refused", () => {
    expect(() => provider("file:///etc/passwd")).toThrow("Unsupported token endpoint protocol");
    expect(() => provider("javascript:alert(1)")).toThrow("Unsupported token endpoint protocol");
  });

  test("retryable responses are retried with bounded backoff, then fail cleanly", async () => {
    await withServer(
      () => ({ status: 429, body: { Message: "slow down" }, headers: { "Retry-After": "0" } }),
      async (server) => {
        const oauth = provider(`${server.baseUrl}/oauth/token`, { maxRetries: 2 });
        const error = await oauth.getToken().catch((err: unknown) => err);
        expect(error instanceof OAuthError).toBe(true);
        if (error instanceof OAuthError) {
          expect(error.status).toBe(429);
          expect(error.message).not.toContain(SECRET);
        }
        expect(server.count).toBe(3);
      }
    );
  });
});
