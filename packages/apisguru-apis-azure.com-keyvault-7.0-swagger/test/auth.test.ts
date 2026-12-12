import { describe, expect, test } from "bun:test";
import { ApiError, ValidationError, type FetchLike } from "../src/client";
import { OAuthTokenProvider, authorizedFetch } from "../src/auth";
import { scriptedFetch, startServer } from "./chaos-mock";

const TOKEN_URL = "https://login.example.test/oauth2/v2.0/token";

function provider(fetch: FetchLike, extra: { expirySkewMs?: number; maxRetries?: number } = {}) {
  return new OAuthTokenProvider({
    tokenUrl: TOKEN_URL,
    clientId: "client-id",
    clientSecret: "client-secret",
    fetch,
    baseDelayMs: 1,
    expirySkewMs: extra.expirySkewMs ?? 60_000,
    maxRetries: extra.maxRetries ?? 2,
  });
}

describe("oauth: single-flight refresh", () => {
  test("twenty concurrent callers on one provider share one token request", async () => {
    const mock = scriptedFetch([{ delayMs: 5, json: { access_token: "tok-1", expires_in: 3600 } }]);
    const shared = provider(mock.fetch);
    const tokens = await Promise.all(Array.from({ length: 20 }, () => shared.getToken()));
    expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toContain("grant_type=client_credentials");
    expect(mock.calls[0]?.body).toContain("client_id=client-id");
  });

  test("separate providers each refresh once, never twice", async () => {
    const mock = scriptedFetch([{ delayMs: 2, json: { access_token: "tok-1", expires_in: 3600 } }]);
    const providers = Array.from({ length: 5 }, () => provider(mock.fetch));
    const tokens = await Promise.all(providers.flatMap((entry) => [entry.getToken(), entry.getToken()]));
    expect(new Set(tokens).size).toBe(1);
    expect(mock.calls).toHaveLength(5);
  });

  test("the cached token is reused until it nears expiry", async () => {
    let clock = 1_000;
    const mock = scriptedFetch([{ json: { access_token: "tok-1", expires_in: 3600 } }]);
    const cache = new OAuthTokenProvider({
      tokenUrl: TOKEN_URL,
      clientId: "c",
      fetch: mock.fetch,
      expirySkewMs: 60_000,
      now: (): number => clock,
    });
    expect(await cache.getToken()).toBe("tok-1");
    expect(await cache.getToken()).toBe("tok-1");
    expect(mock.calls).toHaveLength(1);
    expect(cache.isFresh()).toBe(true);
    clock += 3_600_000 - 59_999;
    expect(cache.isFresh()).toBe(false);
    expect(await cache.getToken()).toBe("tok-1");
    expect(mock.calls).toHaveLength(2);
  });

  test("forceRefresh mints a new token even while the old one is fresh", async () => {
    const mock = scriptedFetch([
      { json: { access_token: "tok-1", expires_in: 3600 } },
      { json: { access_token: "tok-2", expires_in: 3600 } },
    ]);
    const forced = provider(mock.fetch);
    expect(await forced.getToken()).toBe("tok-1");
    expect(await forced.getToken({ forceRefresh: true })).toBe("tok-2");
    expect(mock.calls).toHaveLength(2);
  });

  test("a failed refresh clears the in-flight promise so the next call retries", async () => {
    const mock = scriptedFetch([
      { status: 400, json: { error: "invalid_client" } },
      { json: { access_token: "tok-2", expires_in: 3600 } },
    ]);
    const flaky = provider(mock.fetch);
    const first = await flaky.getToken().catch((err: unknown) => err);
    expect(first instanceof ApiError).toBe(true);
    if (first instanceof ApiError) {
      expect(first.status).toBe(400);
    }
    expect(await flaky.getToken()).toBe("tok-2");
    expect(mock.calls).toHaveLength(2);
  });

  test("a 429 on the token endpoint is retried honouring Retry-After", async () => {
    const mock = scriptedFetch([
      { status: 429, headers: { "Retry-After": "0" }, json: {} },
      { status: 503, json: {} },
      { json: { access_token: "tok-3", expires_in: 3600 } },
    ]);
    expect(await provider(mock.fetch).getToken()).toBe("tok-3");
    expect(mock.calls).toHaveLength(3);
  });

  test("a malformed token response is refused", async () => {
    const bad = scriptedFetch([{ text: "not json" }]);
    await expect(provider(bad.fetch).getToken()).rejects.toThrow("Malformed token response");

    const missing = scriptedFetch([{ json: { expires_in: 3600 } }]);
    await expect(provider(missing.fetch).getToken()).rejects.toThrow("Token response missing access_token");
  });

  test("a hanging token endpoint is aborted by the timeout", async () => {
    const mock = scriptedFetch([{ hang: true }]);
    const slow = new OAuthTokenProvider({
      tokenUrl: TOKEN_URL,
      clientId: "c",
      fetch: mock.fetch,
      timeoutMs: 25,
      maxRetries: 0,
    });
    const error = await slow.getToken().catch((err: unknown) => err);
    expect((error as DOMException).name).toBe("AbortError");
  });

  test("an aborted caller rejects with AbortError and does not poison the cache", async () => {
    const mock = scriptedFetch([{ hang: true }, { json: { access_token: "tok-4", expires_in: 3600 } }]);
    const cancellable = provider(mock.fetch, { maxRetries: 0 });
    const controller = new AbortController();
    const pending = cancellable.getToken({ signal: controller.signal });
    controller.abort();
    const error = await pending.catch((err: unknown) => err);
    expect(error).toBeInstanceOf(DOMException);
    expect((error as DOMException).name).toBe("AbortError");
    expect(await cancellable.getToken()).toBe("tok-4");
  });
});

describe("oauth: hostile configuration and authorized fetch", () => {
  test("bad token URLs and empty client ids are refused up front", () => {
    expect(() => new OAuthTokenProvider({ tokenUrl: "ftp://login/", clientId: "c" })).toThrow(ValidationError);
    expect(() => new OAuthTokenProvider({ tokenUrl: "javascript:alert(1)", clientId: "c" })).toThrow(
      "Unsupported token URL protocol"
    );
    expect(() => new OAuthTokenProvider({ tokenUrl: "https://u:p@login/", clientId: "c" })).toThrow(
      "Credentials in token URL blocked"
    );
    expect(() => new OAuthTokenProvider({ tokenUrl: TOKEN_URL, clientId: "" })).toThrow("clientId must not be empty");
  });

  test("authorizedFetch attaches the bearer token and replays one 401", async () => {
    const vault = scriptedFetch([{ status: 401, json: { error: { code: "Unauthorized" } } }, { json: { value: [] } }]);
    const tokens = scriptedFetch([
      { json: { access_token: "old-token", expires_in: 3600 } },
      { json: { access_token: "new-token", expires_in: 3600 } },
    ]);
    const auth = authorizedFetch(vault.fetch, provider(tokens.fetch));
    const replayed = await auth("https://myvault.vault.azure.net/keys");
    expect(replayed.status).toBe(200);
    expect(vault.calls).toHaveLength(2);
    expect(vault.calls[0]?.headers.get("Authorization")).toBe("Bearer old-token");
    expect(vault.calls[1]?.headers.get("Authorization")).toBe("Bearer new-token");
    expect(tokens.calls).toHaveLength(2);
  });

  test("authorizedFetch passes non-401 failures straight through", async () => {
    const vault = scriptedFetch([{ status: 503, json: { message: "down" } }]);
    const tokens = scriptedFetch([{ json: { access_token: "tok", expires_in: 3600 } }]);
    const auth = authorizedFetch(vault.fetch, provider(tokens.fetch));
    const response = await auth("https://myvault.vault.azure.net/keys");
    expect(response.status).toBe(503);
    expect(vault.calls).toHaveLength(1);
    expect(tokens.calls).toHaveLength(1);
  });

  test("authorizedFetch end to end against a live token and vault server", async () => {
    const tokenServer = startServer([{ json: { access_token: "live-token", expires_in: 3600 } }]);
    const vaultServer = startServer([{ json: { value: [{ id: "one" }] } }]);
    try {
      const live = new OAuthTokenProvider({
        tokenUrl: `${tokenServer.baseUrl}/token`,
        clientId: "live-client",
        clientSecret: "live-secret",
        fetch,
      });
      const auth = authorizedFetch(fetch, live);
      const response = await auth(`${vaultServer.baseUrl}/secrets`);
      expect(response.status).toBe(200);
      expect(vaultServer.requests[0]?.headers.get("Authorization")).toBe("Bearer live-token");
      expect(tokenServer.requests[0]?.body).toContain("client_secret=live-secret");
      const cached = await auth(`${vaultServer.baseUrl}/keys`);
      expect(cached.status).toBe(200);
      expect(tokenServer.count()).toBe(1);
    } finally {
      await tokenServer.stop();
      await vaultServer.stop();
    }
  });
});

describe("oauth: expiry and retry edge cases", () => {
  test("an already-expired token is not cached", async () => {
    const mock = scriptedFetch([{ json: { access_token: "short", expires_in: 30 } }]);
    const shortLived = provider(mock.fetch, { expirySkewMs: 60_000 });
    expect(await shortLived.getToken()).toBe("short");
    expect(shortLived.isFresh()).toBe(false);
    await shortLived.getToken();
    expect(mock.calls).toHaveLength(2);
  });

  test("a token response without expires_in falls back to a bounded default ttl", async () => {
    const mock = scriptedFetch([{ json: { access_token: "no-expiry" } }]);
    const fallback = provider(mock.fetch);
    expect(await fallback.getToken()).toBe("no-expiry");
    expect(fallback.isFresh()).toBe(true);
    expect(await fallback.getToken()).toBe("no-expiry");
    expect(mock.calls).toHaveLength(1);
  });

  test("a string expires_in is parsed, not ignored", async () => {
    const mock = scriptedFetch([{ json: { access_token: "stringy", expires_in: "1" } }]);
    const stringy = provider(mock.fetch, { expirySkewMs: 0 });
    expect(await stringy.getToken()).toBe("stringy");
    expect(stringy.isFresh()).toBe(true);
  });

  test("a network failure on the token endpoint is retried", async () => {
    const mock = scriptedFetch([{ networkError: "dns failure" }, { json: { access_token: "after-retry", expires_in: 3600 } }]);
    expect(await provider(mock.fetch).getToken()).toBe("after-retry");
    expect(mock.calls).toHaveLength(2);
  });

  test("no client secret means no client_secret field is sent", async () => {
    const mock = scriptedFetch([{ json: { access_token: "public", expires_in: 3600 } }]);
    const publicClient = new OAuthTokenProvider({ tokenUrl: TOKEN_URL, clientId: "public-id", fetch: mock.fetch });
    expect(await publicClient.getToken()).toBe("public");
    expect(mock.calls[0]?.body).toContain("grant_type=client_credentials");
    expect(mock.calls[0]?.body).not.toContain("client_secret");
  });
});
