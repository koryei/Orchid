import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createRefreshFetch } from "../src/auth";
import { jsonResponse, startMockServer, textResponse, type MockServer } from "./mock-server";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

interface AuthHarness {
  server: MockServer;
  client: OrchidClient;
  refreshes: () => number;
  token: () => string;
}

/** Mock identity provider + API that rejects an expired bearer token with 401. */
function authHarness(options: { refreshDelayMs?: number; failRefresh?: boolean } = {}): AuthHarness {
  const refreshDelay = options.refreshDelayMs ?? 25;
  let current = "expired-token";
  let refreshes = 0;
  const server = startMockServer(async (call) => {
    if (call.path === "/oauth/token") {
      refreshes += 1;
      await new Promise((resolve) => {
        setTimeout(resolve, refreshDelay);
      });
      if (options.failRefresh === true) {
        return jsonResponse({ error: "invalid_grant" }, 400);
      }
      current = `fresh-token-${refreshes}`;
      return jsonResponse({ access_token: current });
    }
    if (current !== "expired-token" && call.auth === `Bearer ${current}`) {
      return jsonResponse({ data: { path: call.path, token: current } });
    }
    return jsonResponse({ error: { code: 401, message: "token expired" } }, 401);
  });
  servers.push(server);
  const fetchImpl = createRefreshFetch({
    getToken: () => current,
    refreshToken: async () => {
      const response = await fetch(`${server.baseUrl}/oauth/token`, { method: "POST" });
      const body = (await response.json()) as { access_token?: string; error?: string };
      if (body.access_token === undefined) {
        throw new Error(`refresh rejected: ${body.error ?? "unknown"}`);
      }
      return body.access_token;
    },
  });
  return {
    server,
    client: new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 }),
    refreshes: () => refreshes,
    token: () => current,
  };
}

/** Responses are typed by the SDK; tests read them loosely. */
type Loose = { data: Record<string, unknown> };

describe("OAuth refresh race", () => {
  test("a 401 triggers exactly one refresh and the retried request succeeds", async () => {
    const harness = authHarness();
    const result = (await harness.client.getMyAgent()) as unknown as Loose;
    expect(result.data.token).toBe("fresh-token-1");
    expect(harness.refreshes()).toBe(1);
  });

  test("concurrent 401s share a single in-flight refresh (single flight)", async () => {
    const harness = authHarness({ refreshDelayMs: 30 });
    const results = await Promise.all([
      harness.client.getMyAgent(),
      harness.client.getSystems(),
      harness.client.getFactions(),
      harness.client.getContracts(),
      harness.client.getMyShips(),
    ]);
    expect(results).toHaveLength(5);
    expect(harness.refreshes()).toBe(1);
  });

  test("a later wave reuses the refreshed token without refreshing again", async () => {
    const harness = authHarness({ refreshDelayMs: 5 });
    await harness.client.getMyAgent();
    await harness.client.getSystems();
    expect(harness.refreshes()).toBe(1);
    expect(harness.token()).toBe("fresh-token-1");
  });

  test("a rejected refresh surfaces the failure to every waiting caller", async () => {
    const harness = authHarness({ failRefresh: true, refreshDelayMs: 10 });
    const settled = await Promise.allSettled([
      harness.client.getMyAgent(),
      harness.client.getSystems(),
      harness.client.getFactions(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(harness.refreshes()).toBe(1);
  });

  test("a failing refresh does not poison the next refresh attempt", async () => {
    let attempts = 0;
    let current = "expired-token";
    const server = startMockServer((call) => {
      if (call.path === "/oauth/token") {
        attempts += 1;
        if (attempts === 1) {
          return jsonResponse({ error: "temporarily_unavailable" }, 503);
        }
        current = "recovered-token";
        return jsonResponse({ access_token: current });
      }
      return current !== "expired-token" && call.auth === `Bearer ${current}`
        ? jsonResponse({ data: { ok: true } })
        : jsonResponse({ error: "expired" }, 401);
    });
    servers.push(server);
    const fetchImpl = createRefreshFetch({
      getToken: () => current,
      refreshToken: async () => {
        const response = await fetch(`${server.baseUrl}/oauth/token`, { method: "POST" });
        const body = (await response.json()) as { access_token?: string };
        if (body.access_token === undefined) {
          throw new Error("refresh failed");
        }
        return body.access_token;
      },
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMyAgent()).rejects.toThrow("refresh failed");
    const result = (await client.getMyAgent()) as unknown as Loose;
    expect(result.data).toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("non 401 failures never trigger a refresh", async () => {
    let refreshes = 0;
    const server = startMockServer(() => textResponse("server error", 500));
    servers.push(server);
    const fetchImpl = createRefreshFetch({
      getToken: () => "token",
      refreshToken: async () => {
        refreshes += 1;
        return "other";
      },
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    const error = await client.getSystems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(refreshes).toBe(0);
  });

  test("the refreshed token is forwarded on the retried request", async () => {
    const harness = authHarness({ refreshDelayMs: 2 });
    await harness.client.getMyAgent();
    const authenticated = harness.server.calls.filter((call) => call.auth === "Bearer fresh-token-1");
    expect(authenticated.length).toBe(1);
  });

  test("a request already carrying a valid token skips refresh entirely", async () => {
    let refreshes = 0;
    const server = startMockServer(() => jsonResponse({ data: { ok: true } }));
    servers.push(server);
    const fetchImpl = createRefreshFetch({
      getToken: () => "valid-token",
      refreshToken: async () => {
        refreshes += 1;
        return "unused";
      },
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    await client.getMyAgent();
    expect(refreshes).toBe(0);
    expect(server.calls[0]?.auth).toBe("Bearer valid-token");
  });
});
