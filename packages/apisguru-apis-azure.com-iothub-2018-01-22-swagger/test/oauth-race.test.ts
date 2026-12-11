import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SingleFlightTokenSource } from "../src/auth.js";
import { createResilientClient } from "../src/resilient.js";
import { startChaosMock, type ChaosMock } from "./chaos-mock.js";

const HUB = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" };

let mock: ChaosMock;
let issued = 0;

beforeAll(() => {
  mock = startChaosMock({ tokenDelayMs: 20 });
});

afterAll(async () => {
  await mock.stop();
});

beforeEach(() => {
  mock.reset();
  mock.requests.length = 0;
});

function tokenEndpoint(): () => Promise<string> {
  return async () => {
    const response = await fetch(`${mock.baseUrl}/oauth/token`, { method: "POST" });
    const payload = (await response.json()) as { access_token: string };
    return payload.access_token;
  };
}

describe("single-flight token refresh", () => {
  test("20 concurrent callers share exactly one refresh", async () => {
    const source = new SingleFlightTokenSource(tokenEndpoint());
    const tokens = await Promise.all(Array.from({ length: 20 }, () => source.getToken()));
    expect(new Set(tokens).size).toBe(1);
    expect(source.refreshCount).toBe(1);
    expect(source.sharedCount).toBe(19);
    expect(mock.maxConcurrentTokenRequests).toBe(1);
  });

  test("caches the token until it is invalidated", async () => {
    const source = new SingleFlightTokenSource(tokenEndpoint());
    const first = await source.getToken();
    const second = await source.getToken();
    expect([second, source.refreshCount]).toEqual([first, 1]);

    source.invalidate();
    const third = await source.getToken();
    expect([third === first, source.refreshCount]).toEqual([false, 2]);
  });

  test("expires the token after the configured TTL", async () => {
    let clock = 0;
    const source = new SingleFlightTokenSource(tokenEndpoint(), { ttlMs: 100, now: () => clock });
    await source.getToken();
    clock = 50;
    await source.getToken();
    expect(source.refreshCount).toBe(1);
    clock = 150;
    await source.getToken();
    expect(source.refreshCount).toBe(2);
  });

  test("a failed refresh is shared, counted, and retried by the next caller", async () => {
    let attempts = 0;
    const errors: unknown[] = [];
    const source = new SingleFlightTokenSource(
      async () => {
        attempts++;
        if (attempts === 1) throw new Error("identity provider unavailable");
        return "token-ok";
      },
      { onRefreshError: (error) => errors.push(error) }
    );

    const results = await Promise.allSettled([source.getToken(), source.getToken(), source.getToken()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect([source.refreshCount, source.failureCount, errors.length, source.refreshing]).toEqual([1, 1, 1, false]);

    await expect(source.getToken()).resolves.toBe("token-ok");
    expect(source.refreshCount).toBe(2);
  });

  test("invalidate ignores a stale token that was already replaced", async () => {
    const source = new SingleFlightTokenSource(tokenEndpoint());
    const first = await source.getToken();
    source.invalidate(first);
    const second = await source.getToken();
    expect(second === first).toBe(false);
    source.invalidate(first);
    const third = await source.getToken();
    expect([third === second, source.refreshCount]).toEqual([true, 2]);
  });
});

describe("401 refresh races through the transport", () => {
  test("a burst of 401s triggers exactly one token refresh", async () => {
    const source = new SingleFlightTokenSource(tokenEndpoint());
    await source.getToken();
    issued = mock.tokensIssued;
    mock.script(
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      { kind: "unauthorized" }
    );
    const client = createResilientClient({
      baseUrl: mock.baseUrl,
      tokenSource: source,
      baseDelayMs: 1,
      maxRetries: 1,
      timeoutMs: 2_000,
    });

    const results = await Promise.all([
      client.getHub(HUB),
      client.getHub(HUB),
      client.getHub(HUB),
      client.getHub(HUB),
      client.getHub(HUB),
      client.getHub(HUB),
    ]);

    const names = results.map((entry) => entry?.name);
    expect(names).toEqual(["hub-1", "hub-1", "hub-1", "hub-1", "hub-1", "hub-1"]);
    expect([source.refreshCount, mock.tokensIssued - issued, mock.maxConcurrentTokenRequests]).toEqual([2, 1, 1]);
  });

  test("retries once after a 401 and then succeeds", async () => {
    const source = new SingleFlightTokenSource(tokenEndpoint());
    mock.script({ kind: "unauthorized" });
    const client = createResilientClient({
      baseUrl: mock.baseUrl,
      tokenSource: source,
      baseDelayMs: 1,
      maxRetries: 1,
      timeoutMs: 2_000,
    });

    const hub = await client.getHub(HUB);
    expect([hub?.name, source.refreshCount]).toEqual(["hub-1", 2]);
    expect(mock.requests.filter((entry) => entry.path !== "/oauth/token").length).toBe(2);
  });

  test("sends the bearer token on every request", async () => {
    const source = new SingleFlightTokenSource(tokenEndpoint());
    const client = createResilientClient({ baseUrl: mock.baseUrl, tokenSource: source, timeoutMs: 2_000 });
    await client.getHub(HUB);
    await client.getHub(HUB);
    const calls = mock.requests.filter((entry) => entry.path !== "/oauth/token");
    const expected = `Bearer ${await source.getToken()}`;
    expect(calls.length).toBe(2);
    expect(calls.map((entry) => entry.authorization)).toEqual([expected, expected]);
  });
});
