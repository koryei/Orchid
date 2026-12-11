import { describe, expect, test } from "bun:test";
import { TokenRefresher } from "../src/security";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

describe("oauth: single-flight refresh races", () => {
  test("ten concurrent callers share exactly one token exchange", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      const issued = exchanges;
      await sleep(5);
      return `token-${issued}`;
    });
    const tokens = await Promise.all(Array.from({ length: 10 }, () => refresher.getToken()));
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(exchanges).toBe(1);
    expect(refresher.refreshCount).toBe(1);
  });

  test("a cached token short-circuits without a new exchange", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      return "cached";
    });
    expect(await refresher.getToken()).toBe("cached");
    expect(await refresher.getToken()).toBe("cached");
    expect(exchanges).toBe(1);
    expect(refresher.current).toBe("cached");
  });

  test("invalidate forces the next caller to refresh once more", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      return `token-${exchanges}`;
    });
    await refresher.getToken();
    refresher.invalidate();
    expect(refresher.current).toBeNull();
    const [a, b] = await Promise.all([refresher.getToken(), refresher.getToken()]);
    expect(a).toBe("token-2");
    expect(b).toBe("token-2");
    expect(exchanges).toBe(2);
  });

  test("a failed exchange is shared by every waiter and clears the flight", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      await sleep(2);
      throw new Error("refresh failed");
    });
    const waiters = await Promise.allSettled([
      refresher.getToken(),
      refresher.getToken(),
      refresher.getToken(),
    ]);
    expect(waiters.every((entry) => entry.status === "rejected")).toBe(true);
    expect(exchanges).toBe(1);
    expect(refresher.current).toBeNull();
    await expect(refresher.getToken()).rejects.toThrow();
    expect(exchanges).toBe(2);
  });

  test("a rejected exchange never leaks the raw secret", async () => {
    const refresher = new TokenRefresher(async () => {
      throw new Error("exchange failed for token=leaked-secret-value");
    });
    const first = refresher.getToken();
    const second = refresher.getToken();
    await expect(first).rejects.toThrow(/\[REDACTED\]/);
    await expect(second).rejects.toThrow(/\[REDACTED\]/);
  });

  test("a stale flight can never repopulate the cache after invalidation", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      const issued = exchanges;
      await sleep(3);
      return `token-${issued}`;
    });
    const stale = refresher.getToken();
    await sleep(1);
    refresher.invalidate();
    const fresh = refresher.getToken();
    expect(await stale).toBe("token-1");
    expect(await fresh).toBe("token-2");
    expect(refresher.current).toBe("token-2");
    expect(exchanges).toBe(2);
  });

  test("interleaved refresh and invalidate keep a single flight per epoch", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      await sleep(3);
      return `token-${exchanges}`;
    });
    const firstWave = Promise.all([refresher.getToken(), refresher.getToken()]);
    await sleep(1);
    refresher.invalidate();
    const secondWave = Promise.all([refresher.getToken(), refresher.getToken()]);
    const [first, second] = await Promise.all([firstWave, secondWave]);
    expect(new Set(first).size).toBe(1);
    expect(new Set(second)).toEqual(new Set(["token-2"]));
    expect(exchanges).toBe(2);
  });

  test("sequential waves after invalidation never exceed one exchange each", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      return `token-${exchanges}`;
    });
    for (let wave = 0; wave < 3; wave += 1) {
      refresher.invalidate();
      const tokens = await Promise.all([refresher.getToken(), refresher.getToken()]);
      expect(tokens[0]).toBe(tokens[1]);
    }
    expect(exchanges).toBe(3);
    expect(refresher.refreshCount).toBe(3);
  });
});
