/**
 * OAuth refresh race tests: single-flight refresh, failure recovery,
 * invalidation and header propagation.
 */
import { describe, expect, test } from "bun:test";
import { CloudDirectoryClient, OAuthTokenProvider, type TokenSet } from "../src/index";
import { delay, jsonResponse, mockFetch, rejection } from "./helpers";

function tokenSet(accessToken: string, expiresInMs: number): TokenSet {
  return { accessToken, expiresAt: Date.now() + expiresInMs, refreshToken: "refresh-1" };
}

describe("single-flight refresh", () => {
  test("concurrent callers share exactly one in-flight refresh", async () => {
    let refreshCalls = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("expired", -1000),
      refresh: async () => {
        refreshCalls += 1;
        await delay(5);
        return tokenSet("fresh", 60_000);
      },
    });
    const tokens = await Promise.all(Array.from({ length: 8 }, () => provider.getToken()));
    expect(refreshCalls).toBe(1);
    expect(provider.refreshCount).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["fresh"]));
  });

  test("a fresh token is served from cache without refreshing", async () => {
    let refreshCalls = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("cached", 60_000),
      refresh: async () => {
        refreshCalls += 1;
        return tokenSet("unused", 60_000);
      },
    });
    expect(await provider.getToken()).toBe("cached");
    expect(await provider.getToken()).toBe("cached");
    expect(refreshCalls).toBe(0);
  });

  test("a token inside the expiry skew window is refreshed", async () => {
    let refreshCalls = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("nearly-expired", 10_000),
      expirySkewMs: 30_000,
      refresh: async () => {
        refreshCalls += 1;
        return tokenSet("rotated", 120_000);
      },
    });
    expect(await provider.getToken()).toBe("rotated");
    expect(refreshCalls).toBe(1);
  });

  test("a failed refresh clears the in-flight slot so a later call can retry", async () => {
    let attempts = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("expired", -1),
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh endpoint unavailable");
        }
        return tokenSet("recovered", 60_000);
      },
    });
    const error = await rejection(provider.getToken());
    expect(error.message).toBe("refresh endpoint unavailable");
    expect(await provider.getToken()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("all concurrent callers observe the same refresh failure", async () => {
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        await delay(5);
        throw new Error("invalid_grant");
      },
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, () => rejection(provider.getToken()))
    );
    expect(results.map((error) => error.message)).toEqual([
      "invalid_grant",
      "invalid_grant",
      "invalid_grant",
      "invalid_grant",
    ]);
    expect(provider.refreshCount).toBe(1);
  });

  test("invalidate forces the next call to refresh", async () => {
    let refreshCalls = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("first", 60_000),
      refresh: async () => {
        refreshCalls += 1;
        return tokenSet("second", 60_000);
      },
    });
    expect(await provider.getToken()).toBe("first");
    provider.invalidate();
    expect(await provider.getToken()).toBe("second");
    expect(refreshCalls).toBe(1);
  });
});

describe("token propagation to the SDK", () => {
  test("requests carry the refreshed bearer token", async () => {
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("expired", -5),
      refresh: async () => tokenSet("bearer-abc", 60_000),
    });
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      tokenProvider: provider,
    });
    await client.listDirectories({});
    expect(mock.requests[0]?.headers.get("Authorization")).toBe("Bearer bearer-abc");
  });

  test("concurrent SDK calls trigger a single refresh", async () => {
    let refreshCalls = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("expired", -5),
      refresh: async () => {
        refreshCalls += 1;
        await delay(5);
        return tokenSet("shared", 60_000);
      },
    });
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      tokenProvider: provider,
    });
    await Promise.all([
      client.listDirectories({}),
      client.listPublishedSchemaArns({}),
      client.listManagedSchemaArns({}),
    ]);
    expect(refreshCalls).toBe(1);
    for (const request of mock.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer shared");
    }
  });

  test("an explicit Authorization header overrides the provider", async () => {
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("provider-token", 60_000),
      refresh: async () => tokenSet("unused", 60_000),
    });
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      tokenProvider: provider,
    });
    await client.listDirectories({}, { headers: { Authorization: "Bearer explicit" } });
    expect(mock.requests[0]?.headers.get("Authorization")).toBe("Bearer explicit");
  });

  test("no Authorization header is sent without a token provider", async () => {
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
    });
    await client.listDirectories({});
    expect(mock.requests[0]?.headers.get("Authorization")).toBeNull();
  });
});
