/**
 * OAuth token refresh race tests: many concurrent requests must trigger a
 * single token refresh (single-flight), reuse the cached token, and refresh
 * again after invalidation.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, createClient } from "../src/client";
import { type ChaosServer, ok, startChaosServer, transient } from "./helpers/mock-server";

const OPS = "/providers/Microsoft.Compute/operations";
const CONCURRENCY = 25;

let server: ChaosServer | null = null;

function mock(): ChaosServer {
  server = startChaosServer([ok({ value: [] })]);
  return server;
}

afterEach(() => {
  server?.stop();
  server = null;
});

describe("single-flight OAuth refresh", () => {
  test("concurrent requests share exactly one refresh", async () => {
    const target = mock();
    target.tokenLatencyMs = 30;
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return "shared-token";
      },
    });
    const results = await Promise.all(
      Array.from({ length: CONCURRENCY }, () => client.requestOperation("GET", OPS))
    );
    expect(results).toHaveLength(CONCURRENCY);
    expect(refreshes).toBe(1);
    for (const hit of target.hits) {
      expect(hit.authorization).toBe("Bearer shared-token");
    }
  });

  test("a provider backed by the mock token endpoint is called once", async () => {
    const target = mock();
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      accessToken: async () => {
        const response = await fetch(`${target.baseUrl}/oauth2/token`);
        const payload = (await response.json()) as { access_token: string };
        return payload.access_token;
      },
    });
    await Promise.all(Array.from({ length: CONCURRENCY }, () => client.requestOperation("GET", OPS)));
    expect(target.tokenIssues).toHaveLength(1);
    expect(new Set(target.hits.map((hit) => hit.authorization)).size).toBe(1);
    expect(target.hits[0]?.authorization).toBe("Bearer token-1");
  });

  test("a later request reuses the cached token without refreshing", async () => {
    const target = mock();
    let refreshes = 0;
    const client = createClient({
      baseUrl: target.baseUrl,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.requestOperation("GET", OPS);
    await client.requestOperation("GET", OPS);
    expect(refreshes).toBe(1);
  });

  test("invalidateToken forces exactly one new refresh for the next batch", async () => {
    const target = mock();
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await client.requestOperation("GET", OPS);
    client.invalidateToken();
    await Promise.all(Array.from({ length: 10 }, () => client.requestOperation("GET", OPS)));
    expect(refreshes).toBe(2);
    expect(target.hits[0]?.authorization).toBe("Bearer token-1");
    expect(target.hits[target.hits.length - 1]?.authorization).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached and is retried by the next caller", async () => {
    const target = mock();
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    await expect(client.requestOperation("GET", OPS)).rejects.toThrow("token endpoint unavailable");
    const result = await client.requestOperation("GET", OPS);
    expect(result).toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(target.hits).toHaveLength(1);
    expect(target.hits[0]?.authorization).toBe("Bearer recovered-token");
  });

  test("a 401 response invalidates the cached token", async () => {
    server = startChaosServer([{ status: 401, body: "{\"code\":\"ExpiredToken\"}" }, ok({ value: [] })]);
    const target = server;
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.requestOperation("GET", OPS)).rejects.toThrow("HTTP 401");
    await client.requestOperation("GET", OPS);
    expect(refreshes).toBe(2);
    expect(target.hits[1]?.authorization).toBe("Bearer token-2");
  });

  test("a static string token never invokes a provider", async () => {
    const target = mock();
    const client = new OrchidClient({ baseUrl: target.baseUrl, accessToken: "static-token" });
    await client.requestOperation("GET", OPS);
    expect(target.hits[0]?.authorization).toBe("Bearer static-token");
    expect(target.tokenIssues).toHaveLength(0);
  });

  test("anonymous clients send no Authorization header", async () => {
    const target = mock();
    await new OrchidClient({ baseUrl: target.baseUrl }).requestOperation("GET", OPS);
    expect(target.hits[0]?.authorization).toBeNull();
  });

  test("refresh is shared across retries of an outage", async () => {
    server = startChaosServer([transient(503), ok({ value: [] })]);
    const target = server;
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      accessToken: async () => {
        refreshes += 1;
        return "retry-token";
      },
    });
    await client.requestOperation("GET", OPS);
    expect(target.hits).toHaveLength(2);
    expect(refreshes).toBe(1);
  });
});
