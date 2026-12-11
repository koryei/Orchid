import { describe, expect, test } from "bun:test";
import { MAX_REFRESH_ATTEMPTS, TokenRefresher, type OAuthTokenSet } from "../src/auth";
import { GuardError } from "../src/guards";

const expired = (refreshToken = "rt-1"): OAuthTokenSet => ({
  accessToken: "stale",
  refreshToken,
  expiresAt: 0,
});

const later = (): number => Date.now() + 60_000;

describe("chaos: OAuth single-flight refresh", () => {
  test("16 concurrent callers share exactly one refresh round trip", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(expired(), async (refreshToken) => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { accessToken: `fresh-${calls}`, refreshToken: `${refreshToken}-next`, expiresAt: later() };
    });
    const tokens = await Promise.all(Array.from({ length: 16 }, () => refresher.getAccessToken()));
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(refresher.refreshes).toBe(1);
    expect(refresher.token.refreshToken).toBe("rt-1-next");
  });

  test("a second wave after expiry refreshes again with the rotated token", async () => {
    const seen: string[] = [];
    let clock = 0;
    const refresher = new TokenRefresher(
      { accessToken: "a0", refreshToken: "rt-0", expiresAt: 10 },
      async (refreshToken) => {
        seen.push(refreshToken);
        clock += 100;
        return { accessToken: `a${seen.length}`, refreshToken: `rt-${seen.length}`, expiresAt: clock + 50 };
      }
    );
    expect(await refresher.getAccessToken(0)).toBe("a0");
    expect(await refresher.getAccessToken(50)).toBe("a1");
    expect(await refresher.getAccessToken(120)).toBe("a1");
    expect(await refresher.getAccessToken(200)).toBe("a2");
    expect(seen).toEqual(["rt-0", "rt-1"]);
  });

  test("a refresh returning an already expired token is retried, not handed out", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(expired(), async () => {
      calls += 1;
      if (calls === 1) return { accessToken: "short-lived", refreshToken: "rt-2", expiresAt: 0 };
      return { accessToken: "long-lived", refreshToken: "rt-3", expiresAt: later() };
    });
    expect(await refresher.getAccessToken()).toBe("long-lived");
    expect(calls).toBe(2);
  });

  test("a persistently expired refresh stops after a bounded number of attempts", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(expired(), async () => {
      calls += 1;
      return { accessToken: `short-${calls}`, refreshToken: "rt-x", expiresAt: 0 };
    });
    await expect(refresher.getAccessToken()).rejects.toBeInstanceOf(GuardError);
    expect(calls).toBeLessThanOrEqual(MAX_REFRESH_ATTEMPTS);
    expect(calls).toBe(MAX_REFRESH_ATTEMPTS);
  });

  test("a failed refresh rejects every concurrent caller and redacts the token", async () => {
    const refresher = new TokenRefresher(expired("rt-secret"), async () => {
      throw new Error("token endpoint said no for rt-secret");
    });
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => refresher.getAccessToken())
    );
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    for (const entry of results) {
      if (entry.status === "rejected") {
        const message = entry.reason instanceof Error ? entry.reason.message : String(entry.reason);
        expect(message).not.toContain("rt-secret");
        expect(entry.reason).toBeInstanceOf(GuardError);
      }
    }
  });

  test("after a failure the next caller can retry the refresh", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(expired(), async () => {
      calls += 1;
      if (calls === 1) throw new Error("transient");
      return { accessToken: "recovered", refreshToken: "rt-2", expiresAt: later() };
    });
    await expect(refresher.getAccessToken()).rejects.toBeInstanceOf(GuardError);
    expect(await refresher.getAccessToken()).toBe("recovered");
    expect(calls).toBe(2);
  });

  test("an empty access token from the endpoint is refused", async () => {
    const refresher = new TokenRefresher(expired(), async () => ({
      accessToken: "",
      refreshToken: "rt-2",
      expiresAt: later(),
    }));
    await expect(refresher.getAccessToken()).rejects.toBeInstanceOf(GuardError);
  });

  test("concurrent callers never observe a half-updated token set", async () => {
    const observed: string[] = [];
    const refresher = new TokenRefresher(expired(), async () => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      return { accessToken: "atomic", refreshToken: "rt-2", expiresAt: later() };
    });
    const tokens = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const token = await refresher.getAccessToken();
        observed.push(refresher.token.accessToken);
        return token;
      })
    );
    expect(tokens.every((token) => token === "atomic")).toBe(true);
    expect(observed.every((token) => token === "atomic" || token === "stale")).toBe(true);
  });
});

describe("chaos: OAuth refresh races under rotation", () => {
  test("concurrent waiters do not stampede when the first refresh returns an expired token", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(expired(), async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 3));
      if (calls === 1) return { accessToken: "still-expired", refreshToken: "rt-2", expiresAt: 0 };
      return { accessToken: "fresh", refreshToken: "rt-3", expiresAt: later() };
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => refresher.getAccessToken()));
    expect(tokens.every((token) => token === "fresh")).toBe(true);
    expect(calls).toBe(2);
    expect(refresher.refreshes).toBe(2);
  });

  test("the refresh token passed to the endpoint is always the newest one", async () => {
    const seen: string[] = [];
    const refresher = new TokenRefresher(expired("rt-0"), async (refreshToken) => {
      seen.push(refreshToken);
      await new Promise((resolve) => setTimeout(resolve, 2));
      return { accessToken: `a-${seen.length}`, refreshToken: `rt-${seen.length}`, expiresAt: later() };
    });
    await Promise.all(Array.from({ length: 6 }, () => refresher.getAccessToken()));
    expect(seen).toEqual(["rt-0"]);
  });

  test("a burst while one refresh is in flight reuses the in-flight promise", async () => {
    let resolveRefresh: (value: OAuthTokenSet) => void = () => undefined;
    let calls = 0;
    const refresher = new TokenRefresher(expired(), () => {
      calls += 1;
      return new Promise<OAuthTokenSet>((resolve) => {
        resolveRefresh = resolve;
      });
    });
    const waiters = Array.from({ length: 5 }, () => refresher.getAccessToken());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls).toBe(1);
    resolveRefresh({ accessToken: "done", refreshToken: "rt-9", expiresAt: later() });
    const tokens = await Promise.all(waiters);
    expect(tokens).toEqual(["done", "done", "done", "done", "done"]);
    expect(calls).toBe(1);
  });

  test("a non-Error rejection is still wrapped and redacted", async () => {
    const refresher = new TokenRefresher(expired("rt-hidden"), async () => {
      throw "rt-hidden exploded";
    });
    await expect(refresher.getAccessToken()).rejects.toBeInstanceOf(GuardError);
    try {
      await refresher.getAccessToken();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).toContain("OAuth refresh failed");
      expect(message).not.toContain("rt-hidden");
    }
  });

  test("a live token needs no refresh at all", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(
      { accessToken: "live", refreshToken: "rt-live", expiresAt: 1_000 },
      async () => {
        calls += 1;
        return { accessToken: "fresh", refreshToken: "rt-2", expiresAt: later() };
      }
    );
    expect(await refresher.getAccessToken(999)).toBe("live");
    expect(calls).toBe(0);
    expect(refresher.refreshes).toBe(0);
  });
});
