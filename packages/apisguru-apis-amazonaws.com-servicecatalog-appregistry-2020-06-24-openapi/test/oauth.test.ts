import { describe, expect, test } from "bun:test";
import { OAuthTokenSource, createTokenSource } from "../src/auth";
import { deferred, wait } from "./chaos-helpers";

/** A clock the test moves by hand. */
function fakeClock(start = 1_000_000): { now: () => number; advance: (ms: number) => void } {
  let current = start;
  return {
    now: (): number => current,
    advance: (ms: number): void => {
      current += ms;
    },
  };
}

describe("OAuthTokenSource single-flight refresh", () => {
  test("twenty concurrent callers trigger exactly one exchange", async () => {
    const gate = deferred<void>();
    let exchanges = 0;
    const source = new OAuthTokenSource({
      fetchToken: async () => {
        exchanges += 1;
        await gate.promise;
        return { accessToken: `tok-${exchanges}`, expiresInSec: 3600 };
      },
    });

    const waiters = Array.from({ length: 20 }, () => source.getToken());
    expect(exchanges).toBe(1);
    gate.resolve();

    const tokens = await Promise.all(waiters);
    expect(exchanges).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
    expect(source.refreshCount).toBe(1);
  });

  test("a cached token is returned without another exchange", async () => {
    const clock = fakeClock();
    let exchanges = 0;
    const source = createTokenSource({
      now: clock.now,
      fetchToken: async () => {
        exchanges += 1;
        return { accessToken: "cached", expiresInSec: 3600 };
      },
    });

    expect(await source.getToken()).toBe("cached");
    expect(await source.getToken()).toBe("cached");
    await Promise.all([source.getToken(), source.getToken()]);
    expect(exchanges).toBe(1);
    expect(source.hasFreshToken()).toBe(true);
  });

  test("refreshes again once the token is expired", async () => {
    const clock = fakeClock();
    let exchanges = 0;
    const source = new OAuthTokenSource({
      now: clock.now,
      skewMs: 0,
      fetchToken: async () => {
        exchanges += 1;
        return { accessToken: `tok-${exchanges}`, expiresInSec: 10 };
      },
    });

    expect(await source.getToken()).toBe("tok-1");
    clock.advance(9_000);
    expect(await source.getToken()).toBe("tok-1");
    clock.advance(2_000);
    expect(await source.getToken()).toBe("tok-2");
    expect(exchanges).toBe(2);
  });

  test("the expiry skew refreshes before the token really expires", async () => {
    const clock = fakeClock();
    let exchanges = 0;
    const source = new OAuthTokenSource({
      now: clock.now,
      skewMs: 30_000,
      fetchToken: async () => {
        exchanges += 1;
        return { accessToken: `tok-${exchanges}`, expiresInSec: 60 };
      },
    });

    expect(await source.getToken()).toBe("tok-1");
    clock.advance(29_000);
    expect(source.hasFreshToken()).toBe(true);
    clock.advance(2_000);
    expect(source.hasFreshToken()).toBe(false);
    expect(await source.getToken()).toBe("tok-2");
  });

  test("a zero lifetime is never treated as fresh", async () => {
    let exchanges = 0;
    const source = new OAuthTokenSource({
      skewMs: 0,
      fetchToken: async () => {
        exchanges += 1;
        return { accessToken: `tok-${exchanges}`, expiresInSec: 0 };
      },
    });

    expect(await source.getToken()).toBe("tok-1");
    expect(await source.getToken()).toBe("tok-2");
    expect(exchanges).toBe(2);
  });

  test("a rejected exchange reaches every waiter and is not cached", async () => {
    let exchanges = 0;
    const source = new OAuthTokenSource({
      fetchToken: async () => {
        exchanges += 1;
        if (exchanges === 1) {
          throw new Error("identity endpoint unavailable");
        }
        return { accessToken: "recovered", expiresInSec: 3600 };
      },
    });

    const waiters = Array.from({ length: 5 }, () => source.getToken());
    const outcomes = await Promise.allSettled(waiters);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(exchanges).toBe(1);
    expect(source.refreshCount).toBe(1);

    expect(await source.getToken()).toBe("recovered");
    expect(exchanges).toBe(2);
  });

  test("an empty access token is refused and retried later", async () => {
    let exchanges = 0;
    const source = new OAuthTokenSource({
      fetchToken: async () => {
        exchanges += 1;
        return exchanges === 1 ? { accessToken: "" } : { accessToken: "good", expiresInSec: 60 };
      },
    });

    await expect(source.getToken()).rejects.toThrow(/empty access token/);
    expect(await source.getToken()).toBe("good");
    expect(exchanges).toBe(2);
  });

  test("invalidate forces the next caller to exchange again", async () => {
    let exchanges = 0;
    const source = new OAuthTokenSource({
      fetchToken: async () => {
        exchanges += 1;
        return { accessToken: `tok-${exchanges}`, expiresInSec: 3600 };
      },
    });

    expect(await source.getToken()).toBe("tok-1");
    source.invalidate();
    expect(source.hasFreshToken()).toBe(false);
    expect(await source.getToken()).toBe("tok-2");
  });

  test("late arrivals join an in-flight refresh instead of starting one", async () => {
    const gate = deferred<void>();
    let exchanges = 0;
    const source = new OAuthTokenSource({
      fetchToken: async () => {
        exchanges += 1;
        await gate.promise;
        return { accessToken: "shared", expiresInSec: 3600 };
      },
    });

    const first = source.getToken();
    await wait(1);
    const second = source.getToken();
    await wait(1);
    const third = source.getToken();
    expect(exchanges).toBe(1);
    gate.resolve();
    expect(await Promise.all([first, second, third])).toEqual(["shared", "shared", "shared"]);
  });

  test("authorizationHeader wraps the token exactly once", async () => {
    const source = new OAuthTokenSource({
      fetchToken: async () => ({ accessToken: "abc.def", expiresInSec: 60 }),
    });

    expect(await source.authorizationHeader()).toBe("Bearer abc.def");
    expect(await source.authorizationHeader()).toBe("Bearer abc.def");
    expect(source.refreshCount).toBe(1);
  });
});
