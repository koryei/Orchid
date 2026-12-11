import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createClient, type FetchLike, type SemantriaClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { jsonResponse, startChaosServer, type ChaosServer } from "./chaos-harness";

const STALE = "stale-token";

/**
 * Single-flight token provider: concurrent callers share one in-flight refresh
 * so a burst of 401 responses cannot stampede the OAuth endpoint.
 */
class TokenProvider {
  private token = STALE;
  private inflight: Promise<string> | null = null;
  refreshes = 0;
  failNext = false;

  current(): string {
    return this.token;
  }

  refresh(): Promise<string> {
    if (this.inflight !== null) {
      return this.inflight;
    }
    const started = (async (): Promise<string> => {
      this.refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      if (this.failNext) {
        this.failNext = false;
        throw new Error("refresh denied");
      }
      this.token = `fresh-token-${this.refreshes}`;
      return this.token;
    })();
    this.inflight = started;
    const clear = (): void => {
      if (this.inflight === started) {
        this.inflight = null;
      }
    };
    started.then(clear, clear);
    return started;
  }
}

function authedFetch(provider: TokenProvider): FetchLike {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${provider.current()}`);
    const first = await fetch(input, { ...init, headers });
    if (first.status !== 401) {
      return first;
    }
    const token = await provider.refresh();
    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set("Authorization", `Bearer ${token}`);
    return fetch(input, { ...init, headers: retryHeaders });
  };
}

const server: ChaosServer = startChaosServer((request) =>
  request.headers.get("Authorization") === `Bearer ${STALE}`
    ? jsonResponse({ message: "token expired" }, 401)
    : jsonResponse({ api_version: "4.0", service_status: "available" })
);

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function clientWith(provider: TokenProvider, baseDelayMs = 1): SemantriaClient {
  return createClient({
    baseUrl: server.baseUrl,
    fetch: authedFetch(provider),
    baseDelayMs,
    maxRetries: 0,
  });
}

describe("oauth: single-flight refresh races", () => {
  test("a burst of concurrent 401s triggers exactly one refresh", async () => {
    const provider = new TokenProvider();
    const client = clientWith(provider);
    const results = await Promise.all([
      client.getStatus(),
      client.getSubscription(),
      client.getFeatures(),
      client.getEntities(),
      client.getQueries(),
      client.getPhrases(),
    ]);
    expect(provider.refreshes).toBe(1);
    expect(results).toHaveLength(6);
    expect(results.every((entry) => entry !== undefined)).toBe(true);
    expect(server.requests).toHaveLength(12);
  });

  test("later calls reuse the refreshed token without another refresh", async () => {
    const provider = new TokenProvider();
    const client = clientWith(provider);
    await Promise.all([client.getStatus(), client.getStatus()]);
    expect(provider.refreshes).toBe(1);
    await client.getStatus();
    await client.getTaxonomy();
    expect(provider.refreshes).toBe(1);
    expect(provider.current()).toBe("fresh-token-1");
  });

  test("callers arriving mid-refresh join the same in-flight refresh", async () => {
    const provider = new TokenProvider();
    const client = clientWith(provider);
    const first = client.getStatus();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const late = [client.getQueries(), client.getPhrases(), client.getEntities()];
    await Promise.all([first, ...late]);
    expect(provider.refreshes).toBe(1);
    expect(server.requests).toHaveLength(8);
  });

  test("a failed refresh is shared by every waiter and retried afterwards", async () => {
    const provider = new TokenProvider();
    provider.failNext = true;
    const client = clientWith(provider);
    const settled = await Promise.allSettled([
      client.getStatus(),
      client.getQueries(),
      client.getPhrases(),
      client.getEntities(),
    ]);
    expect(provider.refreshes).toBe(1);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    const recovered = await client.getStatus();
    expect(provider.refreshes).toBe(2);
    expect(recovered.api_version).toBe("4.0");
  });

  test("a refresh racing a caller abort never hangs and never double-refreshes", async () => {
    const provider = new TokenProvider();
    const client = clientWith(provider);
    const controller = new AbortController();
    const aborted = client.getStatus({}, { signal: controller.signal }).catch((err: unknown) => err);
    const other = client.getQueries();
    setTimeout(() => controller.abort(), 5);
    const [first, second] = await Promise.all([aborted, other]);
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(provider.refreshes).toBe(1);
  });

  test("refreshed credentials are used by MCP tools as well", async () => {
    const provider = new TokenProvider();
    const mcp = createMcpServer(clientWith(provider));
    const results = await Promise.all([
      mcp.callTool("get_status", {}),
      mcp.callTool("get_subscription", {}),
      mcp.callTool("get_queries", {}),
    ]);
    expect(provider.refreshes).toBe(1);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
  });
});

describe("oauth: shared backoff under retry storms", () => {
  test("concurrent 429 retries share one Retry-After timer", async () => {
    let remaining = 2;
    server.script([]);
    const storm: ChaosServer = server;
    storm.script([
      () => {
        remaining -= 1;
        return jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" });
      },
      () => {
        remaining -= 1;
        return jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" });
      },
      () => jsonResponse({ api_version: "4.0" }),
      () => jsonResponse({ api_version: "4.0" }),
    ]);
    const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    const [first, second] = await Promise.all([client.getStatus(), client.getSubscription()]);
    const elapsed = Date.now() - started;
    expect(first.api_version).toBe("4.0");
    expect(second.api_version).toBe("4.0");
    expect(remaining).toBe(0);
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(elapsed).toBeLessThan(1_900);
  });
});
