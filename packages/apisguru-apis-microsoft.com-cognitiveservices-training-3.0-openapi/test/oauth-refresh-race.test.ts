import { describe, expect, test } from "bun:test";
import { createAuthFetch, createTokenSource } from "../src/auth";
import { OrchidClient, type FetchLike } from "../src/client";

/** A refresh function that resolves only when the test releases it. */
function deferredRefresh() {
  let release: (value: string) => void = () => undefined;
  const gate = new Promise<string>((resolve) => {
    release = resolve;
  });
  let started = 0;
  const fetchToken = (): Promise<string> => {
    started += 1;
    return gate;
  };
  return {
    fetchToken,
    release: (value: string) => release(value),
    started: () => started,
  };
}

const tick = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

describe("single-flight token source", () => {
  test("concurrent getters share one refresh", async () => {
    const refresh = deferredRefresh();
    const source = createTokenSource({ fetchToken: refresh.fetchToken });
    const pending = [source.get(), source.get(), source.get(), source.get()];
    expect(refresh.started()).toBe(1);
    refresh.release("token-a");
    await expect(Promise.all(pending)).resolves.toEqual(["token-a", "token-a", "token-a", "token-a"]);
    expect(refresh.started()).toBe(1);
    await expect(source.get()).resolves.toBe("token-a");
    expect(refresh.started()).toBe(1);
  });

  test("a failed refresh is not cached and the next getter retries", async () => {
    let attempts = 0;
    const source = createTokenSource({
      fetchToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-b";
      },
    });
    await expect(source.get()).rejects.toThrow("refresh failed");
    await expect(source.get()).resolves.toBe("token-b");
    expect(attempts).toBe(2);
  });

  test("concurrent getters all observe a failed refresh", async () => {
    const source = createTokenSource({
      fetchToken: async () => {
        throw new Error("gateway down");
      },
    });
    const results = await Promise.allSettled([source.get(), source.get(), source.get()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("invalidate with a stale token keeps a newer cached token", async () => {
    let seq = 0;
    const source = createTokenSource({
      fetchToken: async () => {
        seq += 1;
        return `token-${seq}`;
      },
    });
    await expect(source.get()).resolves.toBe("token-1");
    source.invalidate("token-0");
    await expect(source.get()).resolves.toBe("token-1");
    source.invalidate("token-1");
    await expect(source.get()).resolves.toBe("token-2");
  });

  test("an expired token is refreshed once for the whole burst", async () => {
    let clock = 1_000;
    let seq = 0;
    const source = createTokenSource({
      now: () => clock,
      ttlMs: 100,
      fetchToken: async () => {
        seq += 1;
        return `token-${seq}`;
      },
    });
    await expect(source.get()).resolves.toBe("token-1");
    clock += 50;
    await expect(source.get()).resolves.toBe("token-1");
    clock += 100;
    const burst = await Promise.all([source.get(), source.get(), source.get()]);
    expect(burst).toEqual(["token-2", "token-2", "token-2"]);
    expect(seq).toBe(2);
  });
});

describe("auth fetch", () => {
  const baseFetch = (calls: string[]): FetchLike => async (_input, init) => {
    const headers = new Headers(init?.headers);
    calls.push(headers.get("Training-Key") ?? "");
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  test("attaches the current token to each request", async () => {
    const calls: string[] = [];
    const tokens = createTokenSource({ fetchToken: async () => "token-x" });
    const fetchImpl = createAuthFetch(tokens, baseFetch(calls));
    await fetchImpl("https://example.test/domains");
    await fetchImpl("https://example.test/projects");
    expect(calls).toEqual(["token-x", "token-x"]);
  });

  test("a 401 triggers exactly one refresh for concurrent requests", async () => {
    let refreshes = 0;
    const tokens = createTokenSource({
      fetchToken: async () => {
        refreshes += 1;
        await tick();
        return `token-${refreshes}`;
      },
    });
    const seen: string[] = [];
    const rejecting: FetchLike = async (_input, init) => {
      const token = new Headers(init?.headers).get("Training-Key") ?? "";
      seen.push(token);
      return token === "token-1" ? new Response("unauthorized", { status: 401 }) : new Response("{}", { status: 200 });
    };
    const fetchImpl = createAuthFetch(tokens, rejecting);
    const responses = await Promise.all([fetchImpl("https://example.test/a"), fetchImpl("https://example.test/b")]);
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(refreshes).toBe(2);
    expect(seen.filter((token) => token === "token-2")).toHaveLength(2);
  });

  test("a persistent 401 is replayed only once", async () => {
    let calls = 0;
    const tokens = createTokenSource({ fetchToken: async () => "always-same" });
    const fetchImpl = createAuthFetch(tokens, async () => {
      calls += 1;
      return new Response("unauthorized", { status: 401 });
    });
    const response = await fetchImpl("https://example.test/a");
    expect(response.status).toBe(401);
    expect(calls).toBe(2);
  });

  test("a CRLF token is rejected", async () => {
    const tokens = createTokenSource({ fetchToken: async () => "bad\r\ntoken" });
    const fetchImpl = createAuthFetch(tokens, baseFetch([]));
    await expect(fetchImpl("https://example.test/a")).rejects.toThrow("CRLF");
  });

  test("works end to end through the SDK client", async () => {
    let refreshes = 0;
    const tokens = createTokenSource({
      fetchToken: async () => {
        refreshes += 1;
        return `bearer-${refreshes}`;
      },
    });
    const authorized: string[] = [];
    const transport: FetchLike = async (_input, init) => {
      authorized.push(new Headers(init?.headers).get("Training-Key") ?? "");
      return new Response(JSON.stringify({ id: "p1" }), { status: 200 });
    };
    const client = new OrchidClient({
      baseUrl: "https://example.test/customvision/v3.0/training",
      fetch: createAuthFetch(tokens, transport),
      maxRetries: 0,
    });
    const results = await Promise.all([client.getProject("p1"), client.getProject("p2"), client.getProject("p3")]);
    expect(results).toEqual([{ id: "p1" }, { id: "p1" }, { id: "p1" }]);
    expect(refreshes).toBe(1);
    expect(new Set(authorized)).toEqual(new Set(["bearer-1"]));
  });
});

describe("token race regressions", () => {
  test("invalidate during an in-flight refresh never resurrects the old token", async () => {
    const resolvers: Array<(value: string) => void> = [];
    let calls = 0;
    const source = createTokenSource({
      fetchToken: () => {
        calls += 1;
        return new Promise<string>((resolve) => {
          resolvers.push(resolve);
        });
      },
    });
    const first = source.get();
    source.invalidate();
    resolvers[0]?.("token-old");
    await expect(first).resolves.toBe("token-old");
    const second = source.get();
    expect(calls).toBe(2);
    resolvers[1]?.("token-new");
    await expect(second).resolves.toBe("token-new");
    await expect(source.get()).resolves.toBe("token-new");
    expect(calls).toBe(2);
  });

  test("no token ever leaks between two independent sources", async () => {
    const a = createTokenSource({ fetchToken: async () => "token-a" });
    const b = createTokenSource({ fetchToken: async () => "token-b" });
    await expect(a.get()).resolves.toBe("token-a");
    await expect(b.get()).resolves.toBe("token-b");
    a.invalidate();
    await expect(a.get()).resolves.toBe("token-a");
    await expect(b.get()).resolves.toBe("token-b");
  });

  test("a refresh burst never exceeds one network call per token lifetime", async () => {
    let calls = 0;
    const source = createTokenSource({
      fetchToken: async () => {
        calls += 1;
        await tick();
        return `token-${calls}`;
      },
    });
    for (let round = 0; round < 5; round += 1) {
      const burst = await Promise.all([source.get(), source.get(), source.get(), source.get(), source.get()]);
      expect(new Set(burst).size).toBe(1);
      source.invalidate();
    }
    expect(calls).toBe(5);
  });
});
