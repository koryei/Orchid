import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { jsonReply, startServer, stopServers } from "./mock-server";

afterAll(() => {
  stopServers();
});

function oauthServer(tokenDelayMs = 30) {
  return startServer((request, call) => {
    if (request.url.includes("/oauth/token")) {
      return {
        status: 200,
        body: JSON.stringify({
          access_token: `token-${call}`,
          token_type: "Bearer",
          expires_in: 3600,
        }),
        headers: { "Content-Type": "application/json" },
        delayMs: tokenDelayMs,
      };
    }
    return jsonReply({ valid: true });
  });
}

describe("OAuth refresh races", () => {
  test("concurrent calls share a single token refresh", async () => {
    const server = oauthServer();
    const client = new OrchidClient({
      baseUrl: server.base,
      oauthTokenUrl: server.oauthUrl,
      oauthClientId: "id",
      oauthRefreshToken: "refresh",
      oauthExpirySkewMs: 0,
    });
    const results = await Promise.all([client.getPing(), client.getPing(), client.getOrders(), client.getProducts()]);
    expect(results).toHaveLength(4);
    const tokenCalls = server.requests.filter((entry) => entry.url.includes("/oauth/token"));
    expect(tokenCalls).toHaveLength(1);
    expect(server.requests.filter((entry) => !entry.url.includes("/oauth/token"))).toHaveLength(4);
  });

  test("sends the bearer token on each API request", async () => {
    const server = oauthServer(0);
    const client = new OrchidClient({ baseUrl: server.base, oauthTokenUrl: server.oauthUrl });
    await client.getPing();
    const apiCall = server.requests.find((entry) => entry.url.includes("/ping"));
    expect(apiCall?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("re-refreshes once the token expires", async () => {
    const server = oauthServer(0);
    let clock = 0;
    const client = new OrchidClient({
      baseUrl: server.base,
      oauthTokenUrl: server.oauthUrl,
      oauthExpirySkewMs: 0,
      now: () => clock,
    });
    await client.getPing();
    await client.getPing();
    expect(server.requests.filter((entry) => entry.url.includes("/oauth/token"))).toHaveLength(1);
    clock = 3_600_001;
    await client.getPing();
    expect(server.requests.filter((entry) => entry.url.includes("/oauth/token"))).toHaveLength(2);
  });

  test("a failed refresh rejects every waiter and allows a later retry", async () => {
    let attempts = 0;
    const server = startServer((request) => {
      if (request.url.includes("/oauth/token")) {
        attempts += 1;
        if (attempts === 1) {
          return jsonReply({ error: "invalid_grant" }, 400);
        }
        return jsonReply({ access_token: "fresh", token_type: "Bearer", expires_in: 3600 });
      }
      return jsonReply({ valid: true });
    });
    const client = new OrchidClient({ baseUrl: server.base, oauthTokenUrl: server.oauthUrl });
    const failures = await Promise.all([
      client.getPing().catch((err: unknown) => err),
      client.getPing().catch((err: unknown) => err),
    ]);
    expect(failures.every((entry) => entry instanceof ApiError)).toBe(true);
    await expect(client.getPing()).resolves.toEqual({ valid: true });
    expect(attempts).toBe(2);
  });

  test("a stored refresh token is reused on the next refresh", async () => {
    const server = startServer((request, call) => {
      if (request.url.includes("/oauth/token")) {
        return jsonReply({
          access_token: `t-${call}`,
          expires_in: 3600,
          refresh_token: `rotated-${call}`,
        });
      }
      return jsonReply({ valid: true });
    });
    let clock = 0;
    const client = new OrchidClient({
      baseUrl: server.base,
      oauthTokenUrl: server.oauthUrl,
      oauthRefreshToken: "initial",
      oauthExpirySkewMs: 0,
      now: () => clock,
    });
    await client.getPing();
    clock = 4_000_000;
    await client.getPing();
    const tokenCalls = server.requests.filter((entry) => entry.url.includes("/oauth/token"));
    expect(tokenCalls).toHaveLength(2);
    expect(tokenCalls[1]?.body).toContain("refresh_token=rotated-1");
  });

  test("rejects a token response without access_token", async () => {
    const server = startServer(() => jsonReply({ token_type: "Bearer" }));
    const client = new OrchidClient({ baseUrl: server.base, oauthTokenUrl: server.oauthUrl });
    const error = await client.getAccessToken().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
  });

  test("explicit Authorization headers win over OAuth", async () => {
    const server = oauthServer(0);
    const client = new OrchidClient({
      baseUrl: server.base,
      oauthTokenUrl: server.oauthUrl,
      authorization: "Element tok, User sec",
    });
    await client.getPing();
    expect(server.requests.filter((entry) => entry.url.includes("/oauth/token"))).toHaveLength(0);
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Element tok, User sec");
  });
});
