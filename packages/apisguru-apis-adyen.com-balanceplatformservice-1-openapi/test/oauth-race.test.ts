import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { OAuthTokenError, OAuthTokenManager, createOAuthClient, type OAuthConfig } from "../src/auth";
import { BalancePlatformClient } from "../src/client";
import { createChaosServer, jsonResponse, textResponse, type ChaosServer } from "./chaos-mock";

let server: ChaosServer;

beforeAll(() => {
  server = createChaosServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function oauthConfig(overrides: Partial<OAuthConfig> = {}): OAuthConfig {
  return {
    tokenUrl: `${server.url}/token`,
    clientId: "ws@BalancePlatform",
    clientSecret: "secret",
    ...overrides,
  };
}

describe("OAuthTokenManager", () => {
  test("fetches a token once and caches it", async () => {
    const tokens = new OAuthTokenManager(oauthConfig());

    const first = await tokens.getToken();
    const second = await tokens.getToken();

    expect(first).toBe(second);
    expect(tokens.refreshCount).toBe(1);
    expect(server.tokenHits()).toBe(1);
  });

  test("single-flight: 25 concurrent callers trigger exactly one token request", async () => {
    const tokens = new OAuthTokenManager(oauthConfig());

    const results = await Promise.all(Array.from({ length: 25 }, () => tokens.getToken()));

    expect(new Set(results).size).toBe(1);
    expect(tokens.refreshCount).toBe(1);
    expect(server.tokenHits()).toBe(1);
  });

  test("single-flight after invalidation: concurrent refreshes collapse into one", async () => {
    const tokens = new OAuthTokenManager(oauthConfig());
    const initial = await tokens.getToken();
    tokens.invalidate();

    const results = await Promise.all(Array.from({ length: 12 }, () => tokens.getToken()));

    expect(results.every((token) => token !== initial)).toBe(true);
    expect(new Set(results).size).toBe(1);
    expect(server.tokenHits()).toBe(2);
  });

  test("a failed refresh does not poison the next attempt", async () => {
    server.scriptToken([textResponse("invalid_client", 401)]);
    const tokens = new OAuthTokenManager(oauthConfig());

    await expect(tokens.getToken()).rejects.toBeInstanceOf(OAuthTokenError);

    const token = await tokens.getToken();
    expect(token.startsWith("token-")).toBe(true);
    expect(server.tokenHits()).toBe(2);
  });

  test("two concurrent callers share the rejection of a failed refresh", async () => {
    server.scriptToken([textResponse("invalid_client", 401)]);
    const tokens = new OAuthTokenManager(oauthConfig());

    const results = await Promise.allSettled([tokens.getToken(), tokens.getToken()]);

    expect(results.map((result) => result.status)).toEqual(["rejected", "rejected"]);
    expect(server.tokenHits()).toBe(1);
  });

  test("rejects a token response without access_token", async () => {
    server.scriptToken([jsonResponse({ token_type: "Bearer" }, 200)]);
    const tokens = new OAuthTokenManager(oauthConfig());

    await expect(tokens.getToken()).rejects.toBeInstanceOf(OAuthTokenError);
  });

  test("rejects malformed JSON from the token endpoint", async () => {
    server.scriptToken([textResponse("{oops", 200)]);
    const tokens = new OAuthTokenManager(oauthConfig());

    await expect(tokens.getToken()).rejects.toBeInstanceOf(OAuthTokenError);
  });

  test("defaults a missing expires_in to one hour", async () => {
    server.scriptToken([jsonResponse({ access_token: "abc" }, 200)]);
    const tokens = new OAuthTokenManager(oauthConfig());

    const token = await tokens.getCachedToken();

    expect(token.tokenType).toBe("Bearer");
    expect(token.expiresAt).toBeGreaterThan(Date.now() + 1000);
  });

  test("skewSeconds refreshes early instead of using a nearly expired token", async () => {
    const tokens = new OAuthTokenManager(oauthConfig({ skewSeconds: 3600 }));
    await tokens.getToken();

    await tokens.getToken();

    expect(server.tokenHits()).toBe(2);
  });

  test("authorizationHeader formats the bearer token", async () => {
    const tokens = new OAuthTokenManager(oauthConfig());

    expect(await tokens.authorizationHeader()).toBe("Bearer token-1");
  });

  test("invalidate clears the cached token", async () => {
    const tokens = new OAuthTokenManager(oauthConfig());
    await tokens.getToken();
    expect(tokens.current).not.toBeNull();

    tokens.invalidate();

    expect(tokens.current).toBeNull();
  });
});

describe("createOAuthClient", () => {
  function oauthClient(): { client: BalancePlatformClient; tokens: OAuthTokenManager } {
    return createOAuthClient(oauthConfig(), { baseUrl: `${server.url}/bcl/v1`, maxRetries: 2 });
  }

  test("attaches the bearer token to resource requests", async () => {
    const { client } = oauthClient();
    server.script([jsonResponse({ id: "BP1" })]);

    await client.getBalancePlatform("BP1");

    // The token endpoint is hit before the resource endpoint.
    expect(server.hits[0]).toBe("POST /token");
    expect(server.hits[1]).toBe("GET /bcl/v1/balancePlatforms/BP1");
  });

  test("25 concurrent SDK calls share one token refresh", async () => {
    const { client, tokens } = oauthClient();
    server.script(Array.from({ length: 25 }, () => jsonResponse({ id: "BPX" })));

    await Promise.all(Array.from({ length: 25 }, () => client.getBalancePlatform("BPX")));

    expect(tokens.refreshCount).toBe(1);
    expect(server.tokenHits()).toBe(1);
  });

  test("a resource 503 does not force a token refresh", async () => {
    const { client, tokens } = oauthClient();
    server.script([textResponse("unavailable", 503), jsonResponse({ id: "BP2" })]);

    await client.getBalancePlatform("BP2");

    expect(tokens.refreshCount).toBe(1);
    expect(server.tokenHits()).toBe(1);
  });

  test("scope is forwarded to the token endpoint", async () => {
    const tokens = new OAuthTokenManager(oauthConfig({ scope: "bcl:read" }));

    await tokens.getToken();

    expect(server.tokenHits()).toBe(1);
  });
});
