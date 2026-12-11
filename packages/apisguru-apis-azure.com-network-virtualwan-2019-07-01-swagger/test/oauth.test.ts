import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { TokenSource } from "../src/auth";
import { chaosMock, countingOAuth, json, rejection, testClient } from "./chaos-mock";

const RG = "TestRG";

describe("oauth: single-flight refresh", () => {
  test("concurrent requests share exactly one refresh", async () => {
    const tokens: string[] = [];
    const oauth = countingOAuth(["stale", "fresh-1", "fresh-2"], { delayMs: 10 });
    const mock = chaosMock(({ init }) => {
      tokens.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ value: [] });
    });
    const client = testClient(mock, { oauth: oauth.oauth });
    await Promise.all([
      client.vpnSitesList(),
      client.virtualHubsList(),
      client.virtualWansList(),
      client.vpnGatewaysList(),
      client.p2sVpnGatewaysList(),
    ]);
    expect(oauth.refreshes()).toBe(1);
    expect(mock.calls).toHaveLength(5);
    expect(new Set(tokens)).toEqual(new Set(["Bearer fresh-1"]));
  });

  test("a fresh token is reused without refreshing", async () => {
    const oauth = countingOAuth(["live"], { expiresAt: Date.now() + 3_600_000 });
    const mock = chaosMock(() => json({ value: [] }));
    const client = testClient(mock, { oauth: oauth.oauth });
    await client.vpnSitesList();
    await client.vpnSitesList();
    expect(oauth.refreshes()).toBe(0);
  });

  test("expired tokens refresh once per expiry window", async () => {
    const oauth = countingOAuth(["old", "new"]);
    const mock = chaosMock(() => json({ value: [] }));
    const client = testClient(mock, { oauth: oauth.oauth });
    await client.vpnSitesList();
    expect(oauth.refreshes()).toBe(1);
    await client.vpnSitesList();
    expect(oauth.refreshes()).toBe(1);
  });

  test("a failed refresh clears the flight so the next call retries", async () => {
    let attempts = 0;
    const source = new TokenSource({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh exploded");
        return { token: "recovered", expiresAt: Date.now() + 3_600_000 };
      },
    });
    await expect(source.get()).rejects.toThrow("refresh exploded");
    await expect(source.get()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("the token expiry skew forces an early refresh", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      token: "soon-expiring",
      expiresAt: Date.now() + 5_000,
      skewMs: 30_000,
      refresh: async () => {
        refreshes += 1;
        return { token: "rotated", expiresAt: Date.now() + 3_600_000 };
      },
    });
    expect(source.fresh()).toBe(false);
    await expect(source.get()).resolves.toBe("rotated");
    expect(refreshes).toBe(1);
  });

  test("each refresh window yields a new generation of tokens", async () => {
    let generation = 0;
    const source = new TokenSource({
      skewMs: 60_000,
      refresh: async () => {
        generation += 1;
        return { token: `gen-${generation}`, expiresAt: Date.now() + 1 };
      },
    });
    const first = await source.get();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await source.get();
    expect([first, second]).toEqual(["gen-1", "gen-2"]);
  });

  test("refresh runs once even when waiters arrive mid-flight", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return { token: "shared", expiresAt: Date.now() + 3_600_000 };
      },
    });
    const first = source.get();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = source.get();
    const third = source.get();
    expect(await Promise.all([first, second, third])).toEqual(["shared", "shared", "shared"]);
    expect(refreshes).toBe(1);
  });

  test("token rotation never leaks a stale bearer token", async () => {
    const headers: string[] = [];
    const oauth = countingOAuth(["stale", "fresh"], { delayMs: 5 });
    const mock = chaosMock(({ init }) => {
      headers.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ name: "hub1" });
    });
    const client = testClient(mock, { oauth: oauth.oauth });
    await Promise.all([client.virtualHubsGet(RG, "hub1"), client.virtualHubsGet(RG, "hub2")]);
    expect(headers).toEqual(["Bearer fresh", "Bearer fresh"]);
  });

  test("static tokens still take precedence when no oauth source exists", async () => {
    const mock = chaosMock(() => json({}));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "sub-1", token: "static" });
    await client.vpnSitesList();
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer static");
  });

  test("an aborted caller does not cancel a shared refresh", async () => {
    const oauth = countingOAuth(["stale", "fresh"], { delayMs: 20 });
    const mock = chaosMock(() => json({ value: [] }));
    const client = testClient(mock, { oauth: oauth.oauth });
    const controller = new AbortController();
    const cancelled = client.vpnSitesList({ signal: controller.signal });
    controller.abort();
    const error = await rejection(cancelled);
    expect(error instanceof Error).toBe(true);
    const result = await client.vpnSitesList();
    expect(result).toEqual({ value: [] });
    expect(oauth.refreshes()).toBe(1);
  });
});
