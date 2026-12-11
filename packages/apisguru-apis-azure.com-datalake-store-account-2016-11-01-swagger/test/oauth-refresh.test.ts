import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TokenSource, refreshingFetch, type AccessToken } from "../src/index";
import { createChaosServer, type ChaosServer } from "./mock-server";

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const LIFETIME_MS = 3_600_000;

let server: ChaosServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function start(): ChaosServer {
  server = createChaosServer();
  return server;
}

interface Idp {
  readonly source: TokenSource;
  readonly issued: string[];
  readonly exchanges: () => number;
}

/**
 * Build a token source over a fake identity provider whose exchange resolves
 * asynchronously, so concurrent callers really overlap.
 */
function identityProvider(options: { failTimes?: number } = {}): Idp {
  const issued: string[] = [];
  let exchanges = 0;
  const failTimes = options.failTimes ?? 0;
  const source = new TokenSource({
    fetchToken: async (): Promise<AccessToken> => {
      exchanges += 1;
      const generation = exchanges;
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (generation <= failTimes) {
        throw new Error("identity provider unavailable");
      }
      const token = `token-generation-${generation}`;
      issued.push(token);
      return { token, expiresAt: Date.now() + LIFETIME_MS };
    },
  });
  return { source, issued, exchanges: () => exchanges };
}

describe("oauth: single-flight refresh", () => {
  test("collapses 25 concurrent callers into one exchange", async () => {
    const idp = identityProvider();
    const tokens = await Promise.all(Array.from({ length: 25 }, () => idp.source.get()));
    expect(new Set(tokens).size).toBe(1);
    expect(idp.exchanges()).toBe(1);
    expect(idp.source.refreshCount).toBe(1);
  });

  test("reuses the cached token until it is invalidated", async () => {
    const idp = identityProvider();
    const first = await idp.source.get();
    expect(await idp.source.get()).toBe(first);
    expect(idp.source.peek()).toBe(first);
    idp.source.invalidate(first);
    expect(idp.source.peek()).toBeNull();
    expect(await idp.source.get()).not.toBe(first);
    expect(idp.exchanges()).toBe(2);
  });

  test("ignores an invalidation aimed at an already replaced token", async () => {
    const idp = identityProvider();
    const first = await idp.source.get();
    idp.source.invalidate(first);
    const second = await idp.source.get();
    idp.source.invalidate(first);
    expect(idp.source.peek()).toBe(second);
    expect(idp.exchanges()).toBe(2);
  });

  test("does not cache beyond the expiry skew", async () => {
    let clock = 1_000;
    let exchanges = 0;
    const source = new TokenSource({
      now: () => clock,
      skewMs: 10,
      fetchToken: async () => {
        exchanges += 1;
        return { token: `t${exchanges}`, expiresAt: clock + 100 };
      },
    });
    expect(await source.get()).toBe("t1");
    clock += 50;
    expect(await source.get()).toBe("t1");
    clock += 45;
    expect(await source.get()).toBe("t2");
    expect(exchanges).toBe(2);
  });

  test("a failed exchange is not cached and is retried by the next caller", async () => {
    const idp = identityProvider({ failTimes: 1 });
    const outcomes = await Promise.allSettled([idp.source.get(), idp.source.get()]);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(idp.source.refreshCount).toBe(0);
    const recovered = await idp.source.get();
    expect(recovered).toBe("token-generation-2");
    expect(idp.exchanges()).toBe(2);
  });
});

describe("oauth: refreshing transport", () => {
  test("replays a 401 exactly once with the refreshed token", async () => {
    const mock = start();
    mock.script(
      { kind: "json", status: 401, body: { error: "expired" } },
      { kind: "json", status: 200, body: { ok: true } }
    );
    const idp = identityProvider();
    const client = new OrchidClient({
      baseUrl: mock.url,
      subscriptionId: SUB,
      fetch: refreshingFetch({ fetch: globalThis.fetch, tokens: idp.source }),
    });
    expect(await client.operationsList()).toEqual({ ok: true });
    expect(mock.count()).toBe(2);
    expect(mock.requests[0]?.authorization).toBe("Bearer token-generation-1");
    expect(mock.requests[1]?.authorization).toBe("Bearer token-generation-2");
  });

  test("stops after the refresh budget and returns the 401", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 401, body: { error: "denied" } });
    const idp = identityProvider();
    const client = new OrchidClient({
      baseUrl: mock.url,
      subscriptionId: SUB,
      maxRetries: 0,
      fetch: refreshingFetch({ fetch: globalThis.fetch, tokens: idp.source }),
    });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect(mock.count()).toBe(2);
  });

  test("concurrent 401s share a single refresh exchange", async () => {
    const mock = start();
    for (let index = 0; index < 6; index += 1) {
      mock.script({ kind: "json", status: 401, body: {} }, { kind: "json", status: 200, body: { ok: true } });
    }
    const idp = identityProvider();
    const client = new OrchidClient({
      baseUrl: mock.url,
      subscriptionId: SUB,
      fetch: refreshingFetch({ fetch: globalThis.fetch, tokens: idp.source }),
    });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(results.length).toBe(4);
    expect(idp.exchanges()).toBeLessThanOrEqual(2);
    expect(mock.count()).toBeGreaterThanOrEqual(4);
  });

  test("never puts the bearer token into an error message", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 401, body: { error: "denied" } });
    const idp = identityProvider();
    const client = new OrchidClient({
      baseUrl: mock.url,
      subscriptionId: SUB,
      maxRetries: 0,
      fetch: refreshingFetch({ fetch: globalThis.fetch, tokens: idp.source }),
    });
    let message = "";
    try {
      await client.operationsList();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain("token-generation");
  });

  test("a 429 is retried by the SDK transport, not by the refresh layer", async () => {
    const mock = start();
    mock.script(
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { ok: true } }
    );
    const idp = identityProvider();
    const client = new OrchidClient({
      baseUrl: mock.url,
      subscriptionId: SUB,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: refreshingFetch({ fetch: globalThis.fetch, tokens: idp.source }),
    });
    expect(await client.operationsList()).toEqual({ ok: true });
    expect(mock.count()).toBe(2);
    expect(idp.exchanges()).toBe(1);
  });
});
