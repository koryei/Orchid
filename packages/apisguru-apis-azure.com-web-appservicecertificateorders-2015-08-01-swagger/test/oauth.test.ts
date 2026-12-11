import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createTokenSource, SingleFlightTokenSource } from "../src/token";

const SUB = "00000000-0000-0000-0000-000000000000";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("single-flight OAuth refresh", () => {
  test("concurrent callers share exactly one refresh", async () => {
    const gate = deferred();
    let calls = 0;
    const source = new SingleFlightTokenSource(async () => {
      calls += 1;
      await gate.promise;
      return "fresh-token";
    });
    const pending = Array.from({ length: 6 }, () => source.get());
    gate.resolve();
    const tokens = await Promise.all(pending);
    expect(calls).toBe(1);
    expect(source.refreshCount).toBe(1);
    expect(tokens.every((token) => token === "fresh-token")).toBe(true);
  });

  test("the cached token is reused without a second refresh", async () => {
    let calls = 0;
    const source = createTokenSource(async () => {
      calls += 1;
      return `token-${calls}`;
    });
    expect(await source.get()).toBe("token-1");
    expect(await source.get()).toBe("token-1");
    expect(calls).toBe(1);
    expect(source.cached).toBe("token-1");
  });

  test("invalidate forces the next call to refresh again", async () => {
    let calls = 0;
    const source = createTokenSource(async () => {
      calls += 1;
      return `token-${calls}`;
    });
    await source.get();
    source.invalidate();
    expect(source.cached).toBeUndefined();
    expect(await source.get()).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let calls = 0;
    const source = createTokenSource(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("identity provider unavailable");
      }
      return "recovered";
    });
    await expect(source.get()).rejects.toThrow("identity provider unavailable");
    expect(source.isRefreshing).toBe(false);
    expect(await source.get()).toBe("recovered");
    expect(calls).toBe(2);
  });

  test("an empty token from the provider is rejected", async () => {
    const source = createTokenSource(async () => "");
    await expect(source.get()).rejects.toThrow("empty token");
    expect(source.cached).toBeUndefined();
  });

  test("onRefresh fires once per successful flight", async () => {
    const seen: string[] = [];
    const source = createTokenSource(async () => "observed", {
      onRefresh: (token) => {
        seen.push(token);
      },
    });
    await Promise.all([source.get(), source.get(), source.get()]);
    expect(seen).toEqual(["observed"]);
  });

  test("refresh is reported in flight until it settles", async () => {
    const gate = deferred();
    const source = createTokenSource(async () => {
      await gate.promise;
      return "late";
    });
    const pending = source.get();
    expect(source.isRefreshing).toBe(true);
    gate.resolve();
    expect(await pending).toBe("late");
    expect(source.isRefreshing).toBe(false);
  });

  test("a retry after failure starts a brand new flight", async () => {
    const gate = deferred();
    let calls = 0;
    const source = createTokenSource(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("boom");
      }
      await gate.promise;
      return "second";
    });
    await expect(source.get()).rejects.toThrow("boom");
    const pending = source.get();
    expect(calls).toBe(2);
    gate.resolve();
    expect(await pending).toBe("second");
    expect(source.refreshCount).toBe(2);
  });
});

describe("token refresh during SDK calls", () => {
  test("concurrent SDK calls all use the refreshed token", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await Bun.sleep(1);
      return "refreshed";
    });
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const token = await source.get();
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    await Promise.all([client.list(SUB), client.list(SUB), client.list(SUB)]);
    expect(refreshes).toBe(1);
    expect(seen).toEqual(["Bearer refreshed", "Bearer refreshed", "Bearer refreshed"]);
  });

  test("a 401 triggers invalidation and a single retry refresh", async () => {
    let tokens = 0;
    const source = createTokenSource(async () => {
      tokens += 1;
      return `token-${tokens}`;
    });
    const seen: (string | null)[] = [];
    let responses = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      responses += 1;
      seen.push(new Headers(init?.headers).get("Authorization"));
      return responses === 1
        ? new Response(JSON.stringify({ code: "Unauthorized" }), { status: 401 })
        : new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: await source.get() });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 401");
    source.invalidate();
    const retry = new OrchidClient({ fetch: fetchImpl, accessToken: await source.get() });
    await expect(retry.list(SUB)).resolves.toEqual({ value: [] });
    expect(tokens).toBe(2);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
  });
});
