/**
 * Chaos: concurrent single-flight OAuth token refresh.
 *
 * A shared token cache must collapse N concurrent callers into one refresh, and
 * a failed refresh must not poison the cache for the next wave.
 */
import { describe, expect, test } from "bun:test";
import { SingleFlightTokenCache } from "@factory/core";
import { OrchidClient } from "../../src/client";
import { createMcpServer } from "../../src/mcp";
import { createMockHttp } from "./mock-http";

const TOKEN = "chaos-bearer-token-value";

interface RefreshSource {
  readonly refresh: () => Promise<{ token: string; expiresInSec: number }>;
  readonly calls: () => number;
}

function counterRefresh(delayMs: number): RefreshSource {
  let calls = 0;
  const refresh = async (): Promise<{ token: string; expiresInSec: number }> => {
    calls += 1;
    const issued = calls;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return { token: `token-${issued}`, expiresInSec: 3600 };
  };
  return { refresh, calls: () => calls };
}

describe("chaos: single-flight token refresh", () => {
  test("twenty concurrent callers share exactly one refresh", async () => {
    const cache = new SingleFlightTokenCache();
    const source = counterRefresh(10);
    const tokens = await Promise.all(Array.from({ length: 20 }, () => cache.get(source.refresh)));
    expect(source.calls()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a cached token is reused until it nears expiry", async () => {
    const cache = new SingleFlightTokenCache();
    const source = counterRefresh(0);
    await cache.get(source.refresh);
    await cache.get(source.refresh);
    await cache.get(source.refresh);
    expect(source.calls()).toBe(1);
  });

  test("forceRefresh races again collapse into one new refresh", async () => {
    const cache = new SingleFlightTokenCache();
    const source = counterRefresh(5);
    await cache.get(source.refresh);
    const refreshed = await Promise.all([
      cache.get(source.refresh, true),
      cache.get(source.refresh, true),
      cache.get(source.refresh, true),
    ]);
    expect(source.calls()).toBe(2);
    expect(refreshed[0]).toBe(refreshed[1] ?? "");
    expect(refreshed[1]).toBe(refreshed[2] ?? "");
  });

  test("a failed refresh releases the flight so the next caller retries", async () => {
    const cache = new SingleFlightTokenCache();
    let attempts = 0;
    const flaky = async (): Promise<{ token: string; expiresInSec: number }> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return { token: "recovered", expiresInSec: 3600 };
    };
    const first = await Promise.allSettled([cache.get(flaky), cache.get(flaky)]);
    expect(first.every((entry) => entry.status === "rejected")).toBe(true);
    expect(await cache.get(flaky)).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("clear drops the token so the next get refreshes", async () => {
    const cache = new SingleFlightTokenCache();
    const source = counterRefresh(0);
    await cache.get(source.refresh);
    cache.clear();
    await cache.get(source.refresh);
    expect(source.calls()).toBe(2);
  });

  test("concurrent MCP tool calls share one bearer token", async () => {
    const mock = createMockHttp([{ status: 200, body: { value: [] } }]);
    const server = createMcpServer(new OrchidClient({ accessToken: TOKEN, fetch: mock.fetch }));
    const results = await Promise.all([
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
    ]);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
    const auth = new Set(mock.requests.map((request) => request.authorization));
    expect(auth.size).toBe(1);
    expect([...auth][0]).toBe(`Bearer ${TOKEN}`);
  });

  test("a refresh race never leaks a token into an MCP error", async () => {
    const unauthorized = { status: 401, body: { error: { code: "Unauthorized", message: TOKEN } } } as const;
    const mock = createMockHttp([unauthorized, unauthorized]);
    const server = createMcpServer(new OrchidClient({ accessToken: TOKEN, fetch: mock.fetch, maxRetries: 0 }));
    const results = await Promise.all([
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
    ]);
    for (const result of results) {
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).not.toContain(TOKEN);
      expect(result.content[0]?.text).toContain("401");
    }
    expect(mock.requests.length).toBe(2);
  });
});
