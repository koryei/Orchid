import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, TokenRefresher, type OAuthTokenRequest } from "../src/client";
import { jsonBody, liveClient, startMock, type MockServer } from "./chaos-helpers";

let running: MockServer | undefined;

afterEach(async () => {
  if (running !== undefined) {
    await running.close();
    running = undefined;
  }
});

const REFRESH: OAuthTokenRequest = {
  grant_type: "refresh_token",
  client_id: "client-1",
  client_secret: "secret-1",
  refresh_token: "refresh-1",
};

describe("chaos: OAuth refresh races", () => {
  test("10 concurrent refreshes collapse into a single network call", async () => {
    running = await startMock([
      { status: 200, body: jsonBody({ access_token: "tok-1", expires_in: 3600, token_type: "OAuth" }) },
    ]);
    const refresher = new TokenRefresher(liveClient(running.url, { maxRetries: 0 }));
    const tokens = await Promise.all(Array.from({ length: 10 }, () => refresher.refresh(REFRESH)));
    expect(tokens).toHaveLength(10);
    expect(new Set(tokens.map((token) => token.access_token))).toEqual(new Set(["tok-1"]));
    expect(running.requests).toBe(1);
    expect(running.seen[0]).toBe("POST /oauth2/token");
  });

  test("a fresh cached token is served without touching the network", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ access_token: "tok-1", expires_in: 3600 }) }]);
    const refresher = new TokenRefresher(liveClient(running.url, { maxRetries: 0 }));
    await refresher.refresh(REFRESH);
    const again = await refresher.refresh(REFRESH);
    expect(again.access_token).toBe("tok-1");
    expect(refresher.isFresh()).toBe(true);
    expect(running.requests).toBe(1);
  });

  test("an expiring token with clock skew triggers a second refresh", async () => {
    running = await startMock([
      { status: 200, body: jsonBody({ access_token: "tok-1", expires_in: 0 }) },
      { status: 200, body: jsonBody({ access_token: "tok-2", expires_in: 3600 }) },
    ]);
    const refresher = new TokenRefresher(liveClient(running.url, { maxRetries: 0 }), { skewMs: 1_000 });
    const first = await refresher.refresh(REFRESH);
    const second = await refresher.refresh(REFRESH);
    expect(first.access_token).toBe("tok-1");
    expect(second.access_token).toBe("tok-2");
    expect(running.requests).toBe(2);
  });

  test("different grants do not share an in-flight refresh", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ access_token: "tok-x", expires_in: 3600 }) }]);
    const refresher = new TokenRefresher(liveClient(running.url, { maxRetries: 0 }));
    const other: OAuthTokenRequest = { ...REFRESH, refresh_token: "refresh-2" };
    await Promise.all([refresher.refresh(REFRESH), refresher.refresh(other)]);
    expect(running.requests).toBe(2);
  });

  test("a failed refresh clears the in-flight slot so the next call retries", async () => {
    running = await startMock([
      { status: 400, body: jsonBody({ error: "invalid_grant" }) },
      { status: 200, body: jsonBody({ access_token: "tok-ok", expires_in: 3600 }) },
    ]);
    const refresher = new TokenRefresher(liveClient(running.url, { maxRetries: 0 }));
    const failure = await refresher.refresh(REFRESH).catch((err: unknown) => err);
    expect(failure instanceof ApiError).toBe(true);
    expect(refresher.pending).toBe(0);
    const recovered = await refresher.refresh(REFRESH);
    expect(recovered.access_token).toBe("tok-ok");
  });

  test("concurrent callers all observe the same rejection", async () => {
    running = await startMock([{ status: 401, body: jsonBody({ error: "invalid_client" }) }]);
    const refresher = new TokenRefresher(liveClient(running.url, { maxRetries: 0 }));
    const results = await Promise.all(
      Array.from({ length: 5 }, () => refresher.refresh(REFRESH).catch((err: unknown) => err))
    );
    expect(results.every((entry) => entry instanceof ApiError)).toBe(true);
    expect(running.requests).toBe(1);
    expect(refresher.token).toBeUndefined();
  });

  test("refresh survives a 429 retry before succeeding", async () => {
    running = await startMock([
      { status: 429, body: jsonBody({ code: 429 }), headers: { "Retry-After": "0.01" } },
      { status: 200, body: jsonBody({ access_token: "tok-after-retry", expires_in: 60 }) },
    ]);
    const refresher = new TokenRefresher(liveClient(running.url, { baseDelayMs: 1, maxRetries: 1 }));
    const token = await refresher.refresh(REFRESH);
    expect(token.access_token).toBe("tok-after-retry");
    expect(running.requests).toBe(2);
  });

  test("grant keys are stable and distinct", () => {
    expect(TokenRefresher.keyOf(REFRESH)).toBe("refresh_token:refresh-1");
    expect(TokenRefresher.keyOf({ ...REFRESH, refresh_token: "other" })).toBe("refresh_token:other");
    expect(TokenRefresher.keyOf({ grant_type: "client_credentials", client_id: "c", client_secret: "s" })).toBe(
      "client_credentials:c"
    );
  });
});
