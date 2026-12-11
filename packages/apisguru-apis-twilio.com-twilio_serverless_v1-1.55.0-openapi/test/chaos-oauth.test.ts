import { describe, expect, test } from "bun:test";
import { TokenError, TokenManager } from "../src/auth";
import { OrchidClient } from "../src/client";
import { chaosFetch, delay, jsonResponse } from "./support";

function countingManager(ttlMs = 60_000, latencyMs = 5): {
  manager: TokenManager;
  minted: () => number;
} {
  let minted = 0;
  const manager = new TokenManager({
    ttlMs,
    refresh: async () => {
      minted += 1;
      const token = `tok-${minted}`;
      await delay(latencyMs);
      return token;
    },
  });
  return { manager, minted: () => minted };
}

describe("chaos: OAuth single-flight refresh races", () => {
  test("32 concurrent getToken calls share exactly one refresh", async () => {
    const { manager, minted } = countingManager();
    const tokens = await Promise.all(Array.from({ length: 32 }, () => manager.getToken()));
    expect(new Set(tokens).size).toBe(1);
    expect(minted()).toBe(1);
    expect(manager.refreshesPerformed).toBe(1);
  });

  test("a cached token is reused until the TTL expires", async () => {
    let clock = 0;
    let minted = 0;
    const manager = new TokenManager({
      ttlMs: 100,
      now: () => clock,
      refresh: async () => {
        minted += 1;
        return `tok-${minted}`;
      },
    });
    expect(await manager.getToken()).toBe("tok-1");
    clock = 50;
    expect(await manager.getToken()).toBe("tok-1");
    clock = 150;
    expect(await manager.getToken()).toBe("tok-2");
    expect(minted).toBe(2);
  });

  test("a rejected token is invalidated and the next caller refreshes", async () => {
    let minted = 0;
    const manager = new TokenManager({
      refresh: async () => {
        minted += 1;
        return `tok-${minted}`;
      },
    });
    const first = await manager.getToken();
    await manager.getToken();
    manager.invalidate(first);
    const second = await manager.getToken();
    expect(second).toBe("tok-2");
    expect(minted).toBe(2);
  });

  test("invalidate of a stale token does not drop the current one", async () => {
    const manager = new TokenManager({ refresh: async () => "tok-current" });
    const current = await manager.getToken();
    manager.invalidate("tok-older");
    expect(await manager.getToken()).toBe(current);
    expect(manager.refreshesPerformed).toBe(1);
  });

  test("a failed refresh rejects every waiter and the next call retries", async () => {
    let attempt = 0;
    const manager = new TokenManager({
      refresh: async () => {
        attempt += 1;
        await delay(2);
        if (attempt === 1) {
          throw new Error("refresh exploded");
        }
        return "tok-recovered";
      },
    });
    const waiters = await Promise.allSettled([manager.getToken(), manager.getToken()]);
    expect(waiters.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    const failure = waiters[0];
    if (failure.status === "rejected") {
      expect(failure.reason instanceof TokenError).toBe(true);
      expect(String(failure.reason.message)).toContain("refresh exploded");
    }
    expect(await manager.getToken()).toBe("tok-recovered");
    expect(manager.refreshing).toBe(false);
  });

  test("an empty token is rejected as a TokenError", async () => {
    const manager = new TokenManager({ refresh: async () => "" });
    const error = await manager.getToken().catch((thrown: unknown) => thrown);
    expect(error instanceof TokenError).toBe(true);
    if (error instanceof TokenError) {
      expect(error.message).toBe("Token refresh returned an empty token");
    }
  });

  test("concurrent SDK calls all carry the single refreshed bearer token", async () => {
    const { manager, minted } = countingManager(60_000, 4);
    const { fetch, calls } = chaosFetch(() => jsonResponse({ sid: "ZS1" }));
    const client = new OrchidClient({ fetch, token: manager, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 16 }, (_value, index) => client.fetchService(`ZS${index}`))
    );
    expect(results).toHaveLength(16);
    expect(minted()).toBe(1);
    const headers = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(headers.size).toBe(1);
    expect([...headers][0]).toBe(`Bearer ${await manager.getToken()}`);
  });

  test("a 401 response invalidates the token and the retry uses a fresh one", async () => {
    const { manager, minted } = countingManager();
    const { fetch, calls } = chaosFetch((_url, _init, hit) =>
      hit === 1 ? jsonResponse({ message: "expired" }, 401) : jsonResponse({ sid: "ZS1" })
    );
    const client = new OrchidClient({ fetch, token: manager, maxRetries: 0 });
    await expect(client.fetchService("ZS1")).rejects.toThrow("HTTP 401");
    expect(minted()).toBe(1);
    await expect(client.fetchService("ZS1")).resolves.toEqual({ sid: "ZS1" });
    expect(minted()).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
  });

  test("concurrent 401 responses trigger a single second refresh", async () => {
    let minted = 0;
    const manager = new TokenManager({
      refresh: async () => {
        minted += 1;
        const token = `tok-${minted}`;
        await delay(3);
        return token;
      },
    });
    const { fetch } = chaosFetch((_url, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      return header === "Bearer tok-1"
        ? jsonResponse({ message: "expired" }, 401)
        : jsonResponse({ ok: true });
    });
    const client = new OrchidClient({ fetch, token: manager, maxRetries: 0 });
    const outcomes = await Promise.allSettled(
      Array.from({ length: 8 }, () => client.fetchService("ZS1"))
    );
    expect(outcomes.every((entry) => entry.status === "rejected")).toBe(true);
    expect(minted).toBe(1);
    await Promise.all(Array.from({ length: 8 }, () => client.fetchService("ZS1")));
    expect(minted).toBe(2);
  });
});
