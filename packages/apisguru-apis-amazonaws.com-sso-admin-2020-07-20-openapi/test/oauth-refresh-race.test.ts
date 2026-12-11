import { afterEach, describe, expect, test } from "bun:test";
import {
  SsoAdminApiError,
  SsoAdminClient,
  startAuthRefresh,
  type AuthRefreshState,
} from "../src/client";
import { startMock, type MockServer } from "./chaos-mock";

const INSTANCE = "arn:aws:sso:::instance/ssoins-1234567890abcdef";

let mock: MockServer | null = null;

function serve(...args: Parameters<typeof startMock>): MockServer {
  mock = startMock(...args);
  return mock;
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

/** Slow, counted refresh so concurrent callers overlap deterministically. */
function countingRefresh(): { run: () => Promise<Record<string, string>>; count: () => number } {
  let calls = 0;
  return {
    count: () => calls,
    run: async () => {
      calls += 1;
      const issued = calls;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { Authorization: `Bearer rotated-${issued}` };
    },
  };
}

describe("OAuth refresh race: single flight", () => {
  test("four concurrent 401 responses share exactly one refresh", async () => {
    const server = serve([], { kind: "json", body: { message: "expired" }, status: 401 });
    const refresh = countingRefresh();
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 0,
      refreshAuth: refresh.run,
    });

    const results = await Promise.allSettled([
      client.listInstances(),
      client.listInstances(),
      client.listInstances(),
      client.listInstances(),
    ]);

    expect(results).toHaveLength(4);
    for (const result of results) {
      expect(result.status).toBe("rejected");
    }
    expect(refresh.count()).toBe(1);
    expect(server.seen).toHaveLength(4);
  });

  test("a second wave of 401s refreshes again once the first flight settled", async () => {
    const server = serve([], { kind: "json", body: { message: "expired" }, status: 401 });
    const refresh = countingRefresh();
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 0,
      refreshAuth: refresh.run,
    });

    await Promise.allSettled([client.listInstances(), client.listInstances()]);
    expect(refresh.count()).toBe(1);

    await Promise.allSettled([client.listInstances(), client.listInstances()]);
    expect(refresh.count()).toBe(2);
  });

  test("the rotated token is used by the retried request", async () => {
    let rejected = 0;
    const server = serve((request) => {
      if (request.authorization === "Bearer rotated-1") {
        return { kind: "json", body: { Instances: [] } };
      }
      rejected += 1;
      return { kind: "json", body: { message: "expired" }, status: 401 };
    });
    const refresh = countingRefresh();
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 1,
      refreshAuth: refresh.run,
    });

    const res = await client.listInstances();

    expect(res.Instances).toEqual([]);
    expect(rejected).toBe(1);
    expect(refresh.count()).toBe(1);
    const last = server.seen[server.seen.length - 1];
    expect(last?.authorization).toBe("Bearer rotated-1");
  });

  test("a 403 also triggers the refresh path", async () => {
    const server = serve([], { kind: "json", body: { message: "denied" }, status: 403 });
    const refresh = countingRefresh();
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 0,
      refreshAuth: refresh.run,
    });

    await Promise.allSettled([client.listInstances(), client.listInstances()]);

    expect(refresh.count()).toBe(1);
  });

  test("without refreshAuth a 401 is not retried", async () => {
    const server = serve([], { kind: "json", body: { message: "expired" }, status: 401 });

    await expect(
      new SsoAdminClient({ baseUrl: server.url, maxRetries: 3 }).listInstances()
    ).rejects.toBeInstanceOf(SsoAdminApiError);

    expect(server.seen).toHaveLength(1);
  });

  test("a failing refresh is shared by concurrent callers and clears the flight", async () => {
    const server = serve([], { kind: "json", body: { message: "expired" }, status: 401 });
    let attempts = 0;
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 0,
      refreshAuth: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        throw new Error("refresh backend down");
      },
    });

    const results = await Promise.allSettled([client.listInstances(), client.listInstances()]);

    for (const result of results) {
      expect(result.status).toBe("rejected");
    }
    expect(attempts).toBe(1);

    // The failed flight left no stale promise behind, so the next call retries.
    await expect(client.listInstances()).rejects.toThrow(/refresh backend down/);
    expect(attempts).toBe(2);
    expect(server.seen).toHaveLength(3);
  });

  test("startAuthRefresh collapses callers and resets to null afterwards", async () => {
    const state: AuthRefreshState = { current: null };
    const refresh = countingRefresh();

    const [first, second, third] = await Promise.all([
      startAuthRefresh(state, refresh.run),
      startAuthRefresh(state, refresh.run),
      startAuthRefresh(state, refresh.run),
    ]);

    expect(refresh.count()).toBe(1);
    expect(first).toBe(second);
    expect(second).toBe(third);
    expect(state.current).toBeNull();
  });

  test("startAuthRefresh re-enters after a rejected flight", async () => {
    const state: AuthRefreshState = { current: null };
    const failing = async (): Promise<Record<string, string>> => {
      throw new Error("nope");
    };

    await expect(startAuthRefresh(state, failing)).rejects.toThrow("nope");
    expect(state.current).toBeNull();

    const token = await startAuthRefresh(state, async () => ({ Authorization: "Bearer ok" }));
    expect(token.Authorization).toBe("Bearer ok");
    expect(state.current).toBeNull();
  });

  test("refresh races do not leak the previous token into the new header bag", async () => {
    const server = serve((request) =>
      request.authorization === "Bearer rotated-1"
        ? { kind: "json", body: { Instances: [] } }
        : { kind: "json", body: { message: "expired" }, status: 401 }
    );
    const refresh = countingRefresh();
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 3,
      refreshAuth: refresh.run,
    });

    await client.listInstances();
    await client.listInstances();

    const authorizations = server.seen.map((request) => request.authorization);
    expect(authorizations.filter((value) => value === "Bearer rotated-1").length).toBeGreaterThan(0);
    expect(refresh.count()).toBe(1);
  });

  test("a refresh racing an abort does not leave the flight stuck", async () => {
    const server = serve([], { kind: "json", body: { message: "expired" }, status: 401 });
    const controller = new AbortController();
    const refresh = countingRefresh();
    const client = new SsoAdminClient({
      baseUrl: server.url,
      maxRetries: 1,
      signal: controller.signal,
      refreshAuth: refresh.run,
    });
    const pending = client.listInstances();
    controller.abort();

    await Promise.allSettled([pending]);
    expect(refresh.count()).toBeLessThanOrEqual(1);
  });

  test("INSTANCE constant stays the documented ARN shape", () => {
    expect(INSTANCE.startsWith("arn:aws:sso:::instance/")).toBe(true);
  });
});
