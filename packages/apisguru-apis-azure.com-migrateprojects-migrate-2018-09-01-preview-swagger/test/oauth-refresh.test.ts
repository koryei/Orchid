import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { TokenRefresher, computeBackoff, parseRetryAfter } from "../src/retry";
import { ResilientOrchidClient, createResilientClient, retryDelayFor } from "../src/resilience";
import { OPERATIONS, PROJECT, PROJECT_PARAMS, PROJECT_RESOURCE } from "./fixtures";

const okFetch: FetchLike = () => Promise.resolve(new Response(JSON.stringify(OPERATIONS), { status: 200 }));

const projectFetch: FetchLike = () =>
  Promise.resolve(new Response(JSON.stringify(PROJECT_RESOURCE), { status: 200 }));

const slow = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("OAuth refresh race", () => {
  test("concurrent requests share one single-flight refresh", async () => {
    let issued = 0;
    const client = createResilientClient({
      fetch: okFetch,
      accessToken: async () => {
        issued += 1;
        await slow(10);
        return `token-${issued}`;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.operationsList()));
    expect(issued).toBe(1);
    expect(client.refresher?.refreshCount).toBe(1);
  });

  test("a cached token is reused by later requests", async () => {
    let issued = 0;
    const client = new ResilientOrchidClient({
      fetch: okFetch,
      accessToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.operationsList();
    await client.operationsList();
    expect(issued).toBe(1);
  });

  test("invalidate forces exactly one new refresh", async () => {
    let issued = 0;
    const client = new ResilientOrchidClient({
      fetch: okFetch,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.operationsList();
    client.refresher?.invalidate();
    await Promise.all([client.operationsList(), client.operationsList()]);
    expect(issued).toBe(2);
  });

  test("a rejected refresh clears the in-flight slot so the next caller retries", async () => {
    let attempts = 0;
    const refresher = new TokenRefresher(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });
    await expect(refresher.get()).rejects.toThrow("refresh failed");
    expect(refresher.isRefreshing).toBe(false);
    await expect(refresher.get()).resolves.toBe("token-ok");
    expect(refresher.refreshCount).toBe(2);
  });

  test("the provider is invoked only once for simultaneous callers", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(async () => {
      calls += 1;
      await slow(5);
      return "shared";
    });
    const tokens = await Promise.all([refresher.get(), refresher.get(), refresher.get(), refresher.get()]);
    expect(tokens).toEqual(["shared", "shared", "shared", "shared"]);
    expect(calls).toBe(1);
  });

  test("a static string token needs no refresher", async () => {
    const client = new ResilientOrchidClient({ fetch: projectFetch, accessToken: "static-token" });
    expect(client.refresher).toBeUndefined();
    const project = await client.migrateProjectsGet(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
  });

  test("the plain client re-invokes a provider per request (no dedupe)", async () => {
    let issued = 0;
    const client = new OrchidClient({
      fetch: okFetch,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    expect(issued).toBe(3);
  });

  test("concurrent refreshes never leak a stale token", async () => {
    let issued = 0;
    const seen: string[] = [];
    const client = new ResilientOrchidClient({
      fetch: (_input, init) => {
        const headers = new Headers(init?.headers);
        seen.push(headers.get("Authorization") ?? "");
        return Promise.resolve(new Response(JSON.stringify(OPERATIONS), { status: 200 }));
      },
      accessToken: async () => {
        issued += 1;
        await slow(2);
        return `token-${issued}`;
      },
    });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(results).toHaveLength(4);
    expect(new Set(seen)).toEqual(new Set(["Bearer token-1"]));
  });
});

describe("Retry-After parsing and backoff", () => {
  test("parses delta seconds", () => {
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("3")).toBe(3000);
    expect(parseRetryAfter(" 7 ")).toBe(7000);
  });

  test("parses an HTTP date relative to now", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:00 GMT", now)).toBe(0);
  });

  test("returns undefined for missing or unparseable values", () => {
    expect(parseRetryAfter(undefined)).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("")).toBeUndefined();
    expect(parseRetryAfter("soon")).toBeUndefined();
    expect(parseRetryAfter("-5")).toBeUndefined();
  });

  test("prefers Retry-After and otherwise grows exponentially", () => {
    expect(computeBackoff(0, 50)).toBe(50);
    expect(computeBackoff(1, 50)).toBe(100);
    expect(computeBackoff(2, 50)).toBe(200);
    expect(computeBackoff(0, 50, 500)).toBe(500);
    expect(computeBackoff(0, 50, 0)).toBe(50);
  });

  test("clamps every delay to the ceiling", () => {
    expect(computeBackoff(20, 50)).toBe(2000);
    expect(computeBackoff(0, 50, 99_999)).toBe(2000);
    expect(computeBackoff(0, 0)).toBe(0);
  });

  test("retryDelayFor reads the Retry-After header of a response", () => {
    const throttled = new Response("{}", { status: 429, headers: { "Retry-After": "2" } });
    expect(retryDelayFor(throttled, 0, 50)).toBe(2000);
    const dated = new Response("{}", {
      status: 503,
      headers: { "Retry-After": "Mon, 01 Jan 2024 00:00:05 GMT" },
    });
    expect(retryDelayFor(dated, 0, 50, Date.parse("2024-01-01T00:00:00Z"))).toBe(2000);
    const near = new Response("{}", {
      status: 503,
      headers: { "Retry-After": "Mon, 01 Jan 2024 00:00:01 GMT" },
    });
    expect(retryDelayFor(near, 0, 50, Date.parse("2024-01-01T00:00:00Z"))).toBe(1000);
    const plain = new Response("{}", { status: 502 });
    expect(retryDelayFor(plain, 3, 10)).toBe(80);
  });
});
