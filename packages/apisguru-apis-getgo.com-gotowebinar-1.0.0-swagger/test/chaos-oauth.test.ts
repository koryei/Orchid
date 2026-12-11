import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { countAuth, json, startMock, type MockServer } from "./chaos-mock";

let mock: MockServer | null = null;

function serve(handler: Parameters<typeof startMock>[0]): MockServer {
  mock = startMock(handler);
  return mock;
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("OAuth refresh races", () => {
  test("concurrent 401s share a single refresh (single-flight)", async () => {
    let refreshes = 0;
    const server = serve((req) => (req.headers.get("authorization") === "Bearer fresh" ? json([]) : json({}, 401)));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => {
        refreshes += 1;
        await delay(10);
        return "Bearer fresh";
      },
    });
    const results = await Promise.all(
      Array.from({ length: 6 }, (_unused, index) => client.getUpcomingWebinars({ organizerKey: index + 1 }))
    );
    expect(results).toHaveLength(6);
    expect(refreshes).toBe(1);
    expect(countAuth(server, "Bearer fresh")).toBe(6);
  });

  test("a later 401 after a completed refresh triggers a fresh refresh", async () => {
    let refreshes = 0;
    let expected = "Bearer token-1";
    const server = serve((req) => {
      if (req.headers.get("authorization") === expected) {
        expected = `Bearer token-${Number(expected.slice(-1)) + 1}`;
        return json([]);
      }
      return json({}, 401);
    });
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => {
        refreshes += 1;
        return `Bearer token-${refreshes}`;
      },
    });
    await client.getUpcomingWebinars({ organizerKey: 1 });
    await client.getUpcomingWebinars({ organizerKey: 2 });
    expect(refreshes).toBe(2);
  });

  test("a 401 does not consume a retry slot when maxRetries is 0", async () => {
    const server = serve((req) => (req.headers.get("authorization") === "Bearer fresh" ? json([]) : json({}, 401)));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      maxRetries: 0,
      refreshAccessToken: async () => "Bearer fresh",
    });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).resolves.toEqual([]);
    expect(server.hits).toHaveLength(2);
  });

  test("repeated 401s after a refresh surface ApiError instead of looping", async () => {
    const server = serve(() => json({ error: "still expired" }, 401));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => "Bearer fresh",
    });
    const error = await client.getUpcomingWebinars({ organizerKey: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.hits).toHaveLength(2);
  });

  test("a rejected refresh propagates the failure once to every waiter", async () => {
    let calls = 0;
    const server = serve(() => json({}, 401));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => {
        calls += 1;
        await delay(5);
        throw new Error("refresh endpoint down");
      },
    });
    const settled = await Promise.allSettled([
      client.getUpcomingWebinars({ organizerKey: 1 }),
      client.getUpcomingWebinars({ organizerKey: 2 }),
      client.getUpcomingWebinars({ organizerKey: 3 }),
    ]);
    expect(calls).toBe(1);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("a refresh returning an injected token is rejected before it is sent", async () => {
    const server = serve(() => json({}, 401));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => "Bearer ok\r\nX-Injected: 1",
    });
    const error = await client.getUpcomingWebinars({ organizerKey: 1 }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).toContain("Invalid CRLF sequence");
    expect(server.hits).toHaveLength(1);
  });

  test("a refresh returning undefined keeps the current token", async () => {
    let requests = 0;
    const server = serve(() => {
      requests += 1;
      return requests === 1 ? json({}, 401) : json([]);
    });
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => undefined,
    });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).resolves.toEqual([]);
    expect(countAuth(server, "Bearer stale")).toBe(2);
  });

  test("concurrent requests keep their own paths while sharing the refresh", async () => {
    const server = serve((req) => (req.headers.get("authorization") === "Bearer fresh" ? json([]) : json({}, 401)));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      refreshAccessToken: async () => {
        await delay(5);
        return "Bearer fresh";
      },
    });
    await Promise.all([
      client.getUpcomingWebinars({ organizerKey: 11 }),
      client.getPanelists({ organizerKey: 22, webinarKey: 33 }),
    ]);
    const paths = server.hits.map((hit) => hit.path);
    expect(paths).toContain("/G2W/rest/organizers/11/upcomingWebinars");
    expect(paths).toContain("/G2W/rest/organizers/22/webinars/33/panelists");
  });

  test("a refreshed token is never leaked in an error body", async () => {
    const secret = "Bearer super-secret-refreshed";
    const server = serve((req) =>
      req.headers.get("authorization") === secret ? json({ token: secret, error: "bad" }, 403) : json({}, 401)
    );
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "Bearer stale",
      maxRetries: 0,
      refreshAccessToken: async () => secret,
    });
    const error = await client.getUpcomingWebinars({ organizerKey: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body).includes(secret)).toBe(false);
      expect(JSON.stringify(error.body)).toContain("[redacted]");
    }
  });

  test("no refresh hook means a 401 is surfaced immediately", async () => {
    const server = serve(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "Bearer stale" });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).rejects.toThrow("HTTP 401");
    expect(server.hits).toHaveLength(1);
  });
});
