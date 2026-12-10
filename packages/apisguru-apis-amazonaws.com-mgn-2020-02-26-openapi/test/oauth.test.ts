import { describe, expect, test } from "bun:test";
import {
  TokenManager,
  bearerHeader,
  bearerSigner,
  createTokenManager,
  type TokenAuth,
} from "../src/auth";
import { MgnClient, type JsonObject } from "../src/client";

/** A fake identity provider counting how many refreshes actually ran. */
function fakeAuth(options: {
  initial?: string;
  delayMs?: number;
  failTimes?: number;
} = {}): TokenAuth & { refreshes: number; tokenValue: string | undefined } {
  const state = {
    refreshes: 0,
    tokenValue: options.initial,
    failuresLeft: options.failTimes ?? 0,
  };
  return {
    get refreshes() {
      return state.refreshes;
    },
    get tokenValue() {
      return state.tokenValue;
    },
    token: () => state.tokenValue,
    refresh: async (): Promise<string> => {
      state.refreshes += 1;
      const issued = `token-${state.refreshes}`;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, options.delayMs ?? 1);
      });
      if (state.failuresLeft > 0) {
        state.failuresLeft -= 1;
        throw new Error("identity provider unavailable");
      }
      state.tokenValue = issued;
      return issued;
    },
  };
}

const SOURCE_SERVER_ID = "s-1234567890abcdef0";

describe("single-flight OAuth refresh", () => {
  test("a burst of concurrent callers triggers exactly one refresh", async () => {
    const auth = fakeAuth({ delayMs: 5 });
    const manager = new TokenManager(auth);

    const tokens = await Promise.all(
      Array.from({ length: 25 }, () => manager.getToken())
    );

    expect(auth.refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("a cached token is returned without refreshing", async () => {
    const auth = fakeAuth({ initial: "cached-token" });
    const manager = new TokenManager(auth);

    expect(await manager.getToken()).toBe("cached-token");
    expect(await manager.getToken()).toBe("cached-token");
    expect(auth.refreshes).toBe(0);
  });

  test("invalidate forces exactly one new refresh shared by later callers", async () => {
    const auth = fakeAuth({ initial: "stale-token", delayMs: 3 });
    const manager = new TokenManager(auth);

    expect(await manager.getToken()).toBe("stale-token");
    manager.invalidate();

    const tokens = await Promise.all([manager.getToken(), manager.getToken(), manager.getToken()]);

    expect(auth.refreshes).toBe(1);
    expect(tokens).toEqual(["token-1", "token-1", "token-1"]);
  });

  test("exposes at most one in-flight refresh while racing", async () => {
    const auth = fakeAuth({ delayMs: 5 });
    const manager = new TokenManager(auth);

    const pending = [manager.getToken(), manager.getToken(), manager.getToken()];
    expect(manager.pendingRefreshes).toBe(1);

    await Promise.all(pending);
    expect(manager.pendingRefreshes).toBe(0);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    const auth = fakeAuth({ failTimes: 1, delayMs: 1 });
    const manager = new TokenManager(auth);

    await expect(manager.getToken()).rejects.toThrow(/identity provider unavailable/);
    expect(manager.pendingRefreshes).toBe(0);

    expect(await manager.getToken()).toBe("token-2");
    expect(auth.refreshes).toBe(2);
  });

  test("every concurrent caller observes the shared rejection", async () => {
    const auth = fakeAuth({ failTimes: 1, delayMs: 2 });
    const manager = new TokenManager(auth);

    const results = await Promise.allSettled([
      manager.getToken(),
      manager.getToken(),
      manager.getToken(),
    ]);

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(auth.refreshes).toBe(1);
  });

  test("a sequential second wave refreshes again once the token expires", async () => {
    const auth = fakeAuth({ delayMs: 1 });
    const manager = new TokenManager(auth);

    const first = await manager.getToken();
    manager.invalidate();
    const second = await manager.getToken();

    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
    expect(auth.refreshes).toBe(2);
  });

  test("bearerHeader and bearerSigner produce the Authorization header", async () => {
    const auth = fakeAuth({ initial: "abc" });
    const manager = createTokenManager(auth);
    const signer = bearerSigner(manager);

    expect(bearerHeader("abc")).toEqual({ Authorization: "Bearer abc" });
    const signed = await signer({ method: "POST", url: "https://example.com/x", headers: {}, body: undefined });
    expect(signed).toEqual({ Authorization: "Bearer abc" });
  });

  test("the signer refreshes once for a burst of concurrent SDK requests", async () => {
    const auth = fakeAuth({ delayMs: 4 });
    const manager = new TokenManager(auth);
    const calls: string[] = [];
    const client = new MgnClient({
      fetch: (async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        calls.push(new Headers(init?.headers).get("Authorization") ?? "");
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof globalThis.fetch,
      signer: bearerSigner(manager),
    });

    const responses = await Promise.all([
      client.pauseReplication({ sourceServerID: SOURCE_SERVER_ID }),
      client.resumeReplication({ sourceServerID: SOURCE_SERVER_ID }),
      client.stopReplication({ sourceServerID: SOURCE_SERVER_ID }),
      client.startReplication({ sourceServerID: SOURCE_SERVER_ID }),
    ]);

    expect(auth.refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    expect(new Set(calls)).toEqual(new Set(["Bearer token-1"]));
    for (const response of responses) {
      expect((response as JsonObject).ok).toBe(true);
    }
  });
});
