import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { jsonResponse, serveMock, type MockServer } from "./chaos-helpers";

const SUB = { subscriptionId: "sub" };

let server: MockServer;

beforeAll(() => {
  server = serveMock(() => jsonResponse({ value: [] }));
});

afterAll(() => {
  server.stop();
});

function mintCounter(delayMs = 5): { mint: () => Promise<string>; mints: () => number } {
  let mints = 0;
  return {
    mints: () => mints,
    mint: async () => {
      mints += 1;
      const issued = mints;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return `token-${issued}`;
    },
  };
}

function unauthorizedOnce(): FetchLike {
  let calls = 0;
  return async (input, init) => {
    calls += 1;
    if (calls === 1) {
      return jsonResponse({ error: { code: "Unauthorized", message: "expired" } }, 401);
    }
    return fetch(input, init);
  };
}

describe("oauth refresh race", () => {
  test("12 concurrent requests share exactly one mint", async () => {
    const counter = mintCounter();
    const client = new OrchidClient({ baseUrl: server.baseUrl, tokenProvider: counter.mint, maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.galleriesList(SUB)));
    expect(results).toHaveLength(12);
    expect(counter.mints()).toBe(1);
  });

  test("every concurrent request carries the same freshly minted bearer", async () => {
    const counter = mintCounter();
    const client = new OrchidClient({ baseUrl: server.baseUrl, tokenProvider: counter.mint, maxRetries: 0 });
    const before = server.state.auth.length;
    await Promise.all(Array.from({ length: 8 }, () => client.galleriesList(SUB)));
    const sent = server.state.auth.slice(before);
    expect(sent).toHaveLength(8);
    expect(new Set(sent)).toEqual(new Set(["Bearer token-1"]));
  });

  test("the minted token is cached for later sequential calls", async () => {
    const counter = mintCounter(1);
    const client = new OrchidClient({ baseUrl: server.baseUrl, tokenProvider: counter.mint, maxRetries: 0 });
    await client.galleriesList(SUB);
    await client.galleriesList(SUB);
    await client.galleriesList(SUB);
    expect(counter.mints()).toBe(1);
  });

  test("a static accessToken never calls the provider", async () => {
    const counter = mintCounter();
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "static-token",
      tokenProvider: counter.mint,
      maxRetries: 0,
    });
    const before = server.state.auth.length;
    await client.galleriesGet({ subscriptionId: "sub", resourceGroupName: "rg", galleryName: "g" });
    expect(counter.mints()).toBe(0);
    expect(server.state.auth[before]).toBe("Bearer static-token");
  });

  test("a 401 invalidates the cached token so the next call re-mints exactly once", async () => {
    const counter = mintCounter(1);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.mint,
      fetch: unauthorizedOnce(),
      maxRetries: 0,
    });
    await expect(client.galleriesList(SUB)).rejects.toThrow("HTTP 401");
    await expect(client.galleriesList(SUB)).resolves.toEqual({ value: [] });
    expect(counter.mints()).toBe(2);
  });

  test("concurrent waiters all observe a rejected mint and a later call retries it", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        if (attempts === 1) {
          throw new Error("refresh rejected");
        }
        return "recovered-token";
      },
    });
    const failures = await Promise.allSettled(Array.from({ length: 6 }, () => client.galleriesList(SUB)));
    expect(failures.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.galleriesList(SUB)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("interleaved awaits still mint once (mutex holds across ticks)", async () => {
    const counter = mintCounter(2);
    const client = new OrchidClient({ baseUrl: server.baseUrl, tokenProvider: counter.mint, maxRetries: 0 });
    const pending: Promise<unknown>[] = [];
    for (let index = 0; index < 20; index += 1) {
      pending.push(client.galleriesList(SUB));
      if (index % 3 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
    }
    await Promise.all(pending);
    expect(counter.mints()).toBe(1);
  });

  test("a token mint failure is not cached as a resolved value", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts < 3) {
          throw new Error("temporary refresh failure");
        }
        return "final-token";
      },
    });
    await expect(client.galleriesList(SUB)).rejects.toThrow("temporary refresh failure");
    await expect(client.galleriesList(SUB)).rejects.toThrow("temporary refresh failure");
    await expect(client.galleriesList(SUB)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(3);
  });

  test("the bearer token never leaks into an ApiError message", async () => {
    const failing: FetchLike = async () =>
      jsonResponse({ error: { message: "denied for Bearer very-secret-token", code: "Unauthorized" } }, 401);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "very-secret-token",
      fetch: failing,
      maxRetries: 0,
    });
    const error = await client.galleriesList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String(error)).not.toContain("very-secret-token");
  });
});
