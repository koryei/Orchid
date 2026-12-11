/**
 * Chaos part 3: OAuth refresh races against the single-flight token holder.
 *
 * Every case models a real failure mode of token caches: thundering herds,
 * a 401 arriving while a refresh is in flight, rejected refreshes, and
 * refreshes that resolve out of order.
 */
import { describe, expect, test } from "bun:test";
import { SingleFlightToken } from "../src/security";

function delayed<T>(value: T, ms: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

describe("chaos: OAuth single-flight refresh races", () => {
  test("collapses a thundering herd of 25 concurrent callers into one refresh", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      return delayed("token-1", 10);
    });
    const results = await Promise.all(Array.from({ length: 25 }, () => token.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
  });

  test("serves the cached token after the first refresh", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      return "cached-token";
    });
    expect(await token.getToken()).toBe("cached-token");
    expect(await token.getToken()).toBe("cached-token");
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is shared by every concurrent caller and then retried", async () => {
    let attempts = 0;
    const token = new SingleFlightToken(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "recovered";
    });
    const settled = await Promise.allSettled([token.getToken(), token.getToken(), token.getToken()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(await token.getToken()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("a non Error rejection is normalised into an Error", async () => {
    const token = new SingleFlightToken(() => Promise.reject("plain string"));
    const error = await token.getToken().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toBe("Token refresh failed");
  });

  test("invalidate during an in-flight refresh discards the stale token", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      return delayed(`token-${refreshes}`, 20);
    });
    const stale = token.getToken();
    await delayed(null, 5);
    // A 401 arrives while the refresh is still running.
    token.invalidate();
    expect(await stale).toBe("token-1");
    // The stale token must not have been cached: the next call refreshes.
    expect(await token.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate after a successful refresh forces exactly one more refresh", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    expect(await token.getToken()).toBe("token-1");
    token.invalidate();
    expect(await token.getToken()).toBe("token-2");
    expect(await token.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("refreshes that resolve out of order never overwrite the newest token", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      const mine = refreshes;
      return delayed(`token-${mine}`, mine === 1 ? 30 : 5);
    });
    const slow = token.getToken();
    await delayed(null, 2);
    token.invalidate();
    const fast = token.getToken();
    expect(await fast).toBe("token-2");
    expect(await slow).toBe("token-1");
    expect(await token.getToken()).toBe("token-2");
  });

  test("concurrent callers after an invalidate share the new single flight", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      return delayed(`token-${refreshes}`, 10);
    });
    expect(await token.getToken()).toBe("token-1");
    token.invalidate();
    const results = await Promise.all([token.getToken(), token.getToken(), token.getToken()]);
    expect(results).toEqual(["token-2", "token-2", "token-2"]);
    expect(refreshes).toBe(2);
  });
});
