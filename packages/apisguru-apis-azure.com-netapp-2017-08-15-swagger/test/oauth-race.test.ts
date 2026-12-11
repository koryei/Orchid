/**
 * OAuth refresh race tests: single-flight rotation under concurrency, expiry
 * handling, failure recovery and end-to-end token rotation through the SDK
 * against the stateful chaos mock.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NetAppClient } from "../src/client";
import { TokenSource } from "../src/oauth";
import { ChaosServer, failure, ok } from "./mock-server";

let server: ChaosServer;

beforeEach(() => {
  server = new ChaosServer().start();
});

afterEach(() => {
  server.stop();
});

describe("oauth: single-flight refresh", () => {
  test("twenty concurrent callers share exactly one refresh", async () => {
    let issued = 0;
    const source = new TokenSource({
      token: "expired",
      ttlMs: 0,
      refresh: async () => {
        issued += 1;
        await Bun.sleep(5);
        return `token-${issued}`;
      },
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => source.getToken()));
    expect(issued).toBe(1);
    expect(source.refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a refresh is not repeated while the rotated token is still valid", async () => {
    let issued = 0;
    const source = new TokenSource({
      ttlMs: 60_000,
      refresh: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    expect(await source.getToken()).toBe("token-1");
    expect(await source.getToken()).toBe("token-1");
    expect(issued).toBe(1);
  });

  test("an expired rotated token triggers a second refresh", async () => {
    let clock = 0;
    let issued = 0;
    const source = new TokenSource({
      ttlMs: 100,
      now: () => clock,
      refresh: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    expect(await source.getToken()).toBe("token-1");
    clock = 200;
    expect(await source.getToken()).toBe("token-2");
    expect(source.refreshes).toBe(2);
  });

  test("a failed refresh clears the shared promise so the next call retries", async () => {
    let attempts = 0;
    const source = new TokenSource({
      token: "expired",
      ttlMs: 0,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh denied");
        }
        return "recovered";
      },
    });
    await expect(source.getToken()).rejects.toThrow("refresh denied");
    expect(source.peek()).toBeUndefined();
    expect(await source.getToken()).toBe("recovered");
    expect(source.refreshes).toBe(1);
  });

  test("concurrent callers all observe the same refresh rejection", async () => {
    let attempts = 0;
    const source = new TokenSource({
      token: "expired",
      ttlMs: 0,
      refresh: async () => {
        attempts += 1;
        await Bun.sleep(5);
        throw new Error("idp unavailable");
      },
    });
    const settled = await Promise.allSettled(Array.from({ length: 10 }, () => source.getToken()));
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("without a refresh callback the static token is returned even when expired", async () => {
    const source = new TokenSource({ token: "static", ttlMs: 0 });
    expect(await source.getToken()).toBe("static");
    expect(source.refreshes).toBe(0);
  });

  test("no token and no refresh callback resolves to undefined", async () => {
    const source = new TokenSource({ ttlMs: 0 });
    expect(await source.getToken()).toBeUndefined();
  });
});

describe("oauth: SDK refresh race under chaos", () => {
  test("concurrent SDK calls rotate the bearer token exactly once", async () => {
    server.script([ok({ value: [] })]);
    let issued = 0;
    const sdk = new NetAppClient({
      fetch: server.fetch(),
      token: "expired-token",
      tokenTtlMs: 0,
      refreshToken: async () => {
        issued += 1;
        await Bun.sleep(5);
        return `rotated-${issued}`;
      },
    });
    await Promise.all(Array.from({ length: 15 }, () => sdk.listOperations()));
    expect(issued).toBe(1);
    const auth = new Set(server.requests.map((request) => request.headers["authorization"]));
    expect(auth).toEqual(new Set(["Bearer rotated-1"]));
  });

  test("a refresh during a 429 retry keeps a single rotation", async () => {
    server.script([failure(429, { "Retry-After": "0" }), ok({ value: [] })]);
    let clock = 0;
    let issued = 0;
    const sdk = new NetAppClient({
      fetch: server.fetch(),
      baseDelayMs: 1,
      maxRetries: 1,
      token: "expired-token",
      tokenTtlMs: 1_000,
      now: () => clock,
      refreshToken: async () => {
        issued += 1;
        return `rotated-${issued}`;
      },
    });
    clock = 5_000;
    await sdk.listOperations();
    expect(issued).toBe(1);
    expect(server.hits).toBe(2);
    const auth = new Set(server.requests.map((request) => request.headers["authorization"]));
    expect(auth).toEqual(new Set(["Bearer rotated-1"]));
  });

  test("a failing refresh rejects the SDK call without leaking the stale token", async () => {
    server.script([ok({ value: [] })]);
    const sdk = new NetAppClient({
      fetch: server.fetch(),
      baseDelayMs: 1,
      maxRetries: 0,
      token: "stale-secret-token",
      tokenTtlMs: 0,
      refreshToken: async () => {
        throw new Error("idp rejected the grant");
      },
    });
    const error = await sdk.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("stale-secret-token");
    expect(server.hits).toBe(0);
  });

  test("the rotated token is reused while it is still valid", async () => {
    server.script([ok({ value: [] })]);
    let issued = 0;
    const sdk = new NetAppClient({
      fetch: server.fetch(),
      tokenTtlMs: 60_000,
      refreshToken: async () => {
        issued += 1;
        return `rotated-${issued}`;
      },
    });
    await sdk.listOperations();
    await sdk.listOperations();
    await sdk.listOperations();
    expect(issued).toBe(1);
    expect(server.hits).toBe(3);
  });
});
