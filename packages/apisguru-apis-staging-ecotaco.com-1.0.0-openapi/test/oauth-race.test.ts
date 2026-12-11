import { afterEach, describe, expect, test } from "bun:test";
import { TokenRefresher, createTokenRefresher } from "../src/auth";
import { json, startChaos, type ChaosHandle } from "./chaos";

let server: ChaosHandle | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

const SECRET = "refresh-secret-token";

describe("OAuth refresh races", () => {
  test("a burst of concurrent callers triggers exactly one refresh", async () => {
    let calls = 0;
    const refresher = new TokenRefresher({
      initialToken: "stale",
      refresh: async () => {
        calls += 1;
        await Bun.sleep(10);
        return `fresh-${calls}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 20 }, () => refresher.refresh()));
    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(refresher.refreshCount).toBe(1);
    expect(refresher.current).toBe("fresh-1");
  });

  test("joiners never receive a superseded token", async () => {
    let calls = 0;
    const refresher = new TokenRefresher({
      initialToken: "t0",
      refresh: async (current) => {
        calls += 1;
        await Bun.sleep(5);
        return `${current}-next`;
      },
    });
    const first = refresher.refresh();
    const joined = refresher.refresh();
    expect(await joined).toBe(await first);
    expect(refresher.current).toBe("t0-next");
    expect(calls).toBe(1);
  });

  test("a second wave after completion refreshes again with the new token", async () => {
    const seen: string[] = [];
    const refresher = new TokenRefresher({
      initialToken: "t0",
      refresh: async (current) => {
        seen.push(current);
        return `${current}+`;
      },
    });
    await refresher.refresh();
    await refresher.refresh();
    expect(seen).toEqual(["t0", "t0+"]);
    expect(refresher.refreshCount).toBe(2);
  });

  test("pending is true only while a refresh is in flight", async () => {
    const refresher = new TokenRefresher({
      initialToken: "t0",
      refresh: async () => {
        await Bun.sleep(5);
        return "t1";
      },
    });
    expect(refresher.pending).toBe(false);
    const task = refresher.refresh();
    expect(refresher.pending).toBe(true);
    await task;
    expect(refresher.pending).toBe(false);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempt = 0;
    const refresher = new TokenRefresher({
      initialToken: SECRET,
      refresh: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error(`provider rejected ${SECRET}`);
        }
        return "recovered";
      },
    });
    const failure = await refresher.refresh().catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    expect(failure instanceof Error ? failure.message : "").not.toContain(SECRET);
    await expect(refresher.refresh()).resolves.toBe("recovered");
    expect(refresher.refreshCount).toBe(1);
  });

  test("an empty token from the provider is rejected", async () => {
    const refresher = new TokenRefresher({ initialToken: "t0", refresh: async () => "" });
    await expect(refresher.refresh()).rejects.toThrow("Token refresh failed");
    expect(refresher.current).toBe("t0");
  });

  test("concurrent callers share a single rejection", async () => {
    let calls = 0;
    const refresher = new TokenRefresher({
      initialToken: "t0",
      refresh: async () => {
        calls += 1;
        throw new Error("boom");
      },
    });
    const settled = await Promise.allSettled([refresher.refresh(), refresher.refresh(), refresher.refresh()]);
    expect(calls).toBe(1);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("concurrent refreshes against a live mock rotate the token once", async () => {
    let rotations = 0;
    server = startChaos(() => {
      rotations += 1;
      return json({ access_token: `token-${rotations}`, expires_in: 3600 });
    });
    const origin = server.origin;
    const refresher = createTokenRefresher({
      initialToken: "expired",
      refresh: async () => {
        const response = await fetch(`${origin}/oauth/token`, { method: "POST" });
        const body = (await response.json()) as { access_token: string };
        return body.access_token;
      },
    });
    const tokens = await Promise.all([refresher.refresh(), refresher.refresh(), refresher.refresh()]);
    expect(new Set(tokens).size).toBe(1);
    expect(rotations).toBe(1);
    expect(server.hitCount()).toBe(1);
  });

  test("a 401 from the token endpoint is retried and then rotates once", async () => {
    server = startChaos((hit) =>
      hit === 1 ? json({ code: 401, message: "expired" }, 401) : json({ access_token: "fresh" })
    );
    const origin = server.origin;
    const refresher = new TokenRefresher({
      initialToken: "stale",
      refresh: async () => {
        const response = await fetch(`${origin}/oauth/token`);
        if (!response.ok) {
          throw new Error(`refresh rejected with ${response.status}`);
        }
        const body = (await response.json()) as { access_token: string };
        return body.access_token;
      },
    });
    await expect(refresher.refresh()).rejects.toThrow("Token refresh failed");
    await expect(refresher.refresh()).resolves.toBe("fresh");
    expect(refresher.current).toBe("fresh");
    expect(server.hitCount()).toBe(2);
  });
});
