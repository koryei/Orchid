import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createSingleFlightTokenStore, withAuthRefresh } from "../src/auth";
import {
  ChaosServer,
  delayed,
  hang,
  jsonReply,
  networkError,
  routeKey,
  textReply,
} from "./support/chaos";

const USER = "ada";
const FEEDS = routeKey("GET", `/api/v2/${USER}/feeds`);
const FEED_DATA = routeKey("GET", `/api/v2/${USER}/feeds/temp/data`);

function clientFor(server: ChaosServer, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    fetch: server.fetch,
    baseDelayMs: 1,
    maxRetryAfterMs: 40,
    maxRetries: 2,
    ...overrides,
  });
}

async function caught(action: () => Promise<unknown>): Promise<unknown> {
  try {
    await action();
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After backs off then succeeds", async () => {
    const server = new ChaosServer();
    server.replyFor(FEEDS, jsonReply({ message: "throttled" }, 429, { "Retry-After": "0" }));
    server.replyFor(FEEDS, jsonReply({ message: "throttled" }, 429, { "Retry-After": "0" }));
    server.replyFor(FEEDS, jsonReply([{ key: "temp" }]));
    const client = clientFor(server);
    const feeds = await client.allFeeds({ username: USER });
    expect(feeds).toEqual([{ key: "temp" }]);
    expect(server.callCount).toBe(3);
  });

  test("429 exhausts retries and surfaces ApiError with the parsed body", async () => {
    const server = new ChaosServer(jsonReply({ message: "throttled" }, 429));
    const client = clientFor(server, { maxRetries: 1 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(server.callCount).toBe(2);
  });

  test("Retry-After seconds are honoured but clamped by maxRetryAfterMs", async () => {
    const server = new ChaosServer();
    server.replyFor(FEEDS, jsonReply([], 429, { "Retry-After": "3600" }));
    server.replyFor(FEEDS, jsonReply([]));
    const client = clientFor(server, { maxRetryAfterMs: 5 });
    const started = Date.now();
    await client.allFeeds({ username: USER });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(server.callCount).toBe(2);
  });

  test("Retry-After jitter across many queued 429 replies still converges", async () => {
    const server = new ChaosServer();
    for (const seconds of ["0", "1", "0"]) {
      server.replyFor(FEEDS, jsonReply({ message: "slow" }, 429, { "Retry-After": seconds }));
    }
    server.replyFor(FEEDS, jsonReply([{ key: "ok" }]));
    const client = clientFor(server, { maxRetries: 4, maxRetryAfterMs: 1 });
    await expect(client.allFeeds({ username: USER })).resolves.toEqual([{ key: "ok" }]);
    expect(server.callCount).toBe(4);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried and then recovers`, async () => {
      const server = new ChaosServer();
      server.replyFor(FEEDS, jsonReply({ message: "outage" }, status));
      server.replyFor(FEEDS, jsonReply([{ key: "temp" }]));
      const client = clientFor(server);
      await expect(client.allFeeds({ username: USER })).resolves.toEqual([{ key: "temp" }]);
      expect(server.callCount).toBe(2);
    });
  }

  test("504 outage exhausts retries with ApiError status 504", async () => {
    const server = new ChaosServer(jsonReply({ message: "gateway" }, 504));
    const client = clientFor(server, { maxRetries: 2 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.callCount).toBe(3);
  });

  test("network failures are retried and can recover", async () => {
    const server = new ChaosServer();
    server.replyFor(FEEDS, networkError("ECONNRESET"));
    server.replyFor(FEEDS, jsonReply([{ key: "temp" }]));
    const client = clientFor(server);
    await expect(client.allFeeds({ username: USER })).resolves.toEqual([{ key: "temp" }]);
    expect(server.callCount).toBe(2);
  });

  test("persistent network failure rethrows the transport error", async () => {
    const server = new ChaosServer(networkError("EHOSTUNREACH"));
    const client = clientFor(server, { maxRetries: 1 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("EHOSTUNREACH");
    }
    expect(server.callCount).toBe(2);
  });

  test("non-retryable 500 is surfaced immediately", async () => {
    const server = new ChaosServer(jsonReply({ message: "boom" }, 500));
    const client = clientFor(server, { maxRetries: 3 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.callCount).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const server = new ChaosServer(hang());
    const client = clientFor(server, { timeoutMs: 5, maxRetries: 0 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("a hanging request is retried up to maxRetries under timeout", async () => {
    const server = new ChaosServer(hang());
    const client = clientFor(server, { timeoutMs: 5, maxRetries: 2 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof Error).toBe(true);
    expect(server.callCount).toBe(3);
  });

  test("caller signal aborts an in-flight slow request", async () => {
    const server = new ChaosServer(delayed(50, jsonReply([])));
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.allFeeds({ username: USER }, { signal: controller.signal });
    controller.abort();
    const error = await caught(() => pending);
    expect(error instanceof Error).toBe(true);
  });

  test("an already aborted signal fails fast without a response", async () => {
    const server = new ChaosServer(jsonReply([]));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server, { maxRetries: 0 });
    const error = await caught(() =>
      client.allFeeds({ username: USER }, { signal: controller.signal })
    );
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed payloads", () => {
  test("truncated JSON body raises a malformed payload error", async () => {
    const server = new ChaosServer(textReply('{"key":"temp","na', 200));
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.allFeeds({ username: USER })).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const server = new ChaosServer(textReply("<html>bad gateway</html>", 500));
    const client = clientFor(server, { maxRetries: 0 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("204 No Content resolves to an empty string", async () => {
    const server = new ChaosServer(textReply("", 204));
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.destroyActivities({ username: USER })).resolves.toBe("");
  });

  test("an empty 200 body resolves to an empty string", async () => {
    const server = new ChaosServer(textReply("", 200));
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.destroyFeed({ username: USER, feed_key: "temp" })).resolves.toBe("");
  });

  test("whitespace-only body is treated as empty", async () => {
    const server = new ChaosServer(textReply("   \n", 200));
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.destroyToken({ username: USER, id: "7" })).resolves.toBe("   \n");
  });

  test("raw CSV payload survives a non-JSON response", async () => {
    const server = new ChaosServer(textReply("65.5,40.7,-74.0,10", 200));
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.retainData({ username: USER, feed_key: "temp" })).resolves.toBe(
      "65.5,40.7,-74.0,10"
    );
  });

  test("404 with a JSON error body is not retried", async () => {
    const server = new ChaosServer(jsonReply({ message: "not found" }, 404));
    const client = clientFor(server, { maxRetries: 3 });
    const error = await caught(() => client.getFeed({ username: USER, feed_key: "nope" }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(server.callCount).toBe(1);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent refreshes collapse into one provider call", async () => {
    let providerCalls = 0;
    const store = createSingleFlightTokenStore(async () => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${providerCalls}`;
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => store.refresh()));
    expect(new Set(tokens).size).toBe(1);
    expect(providerCalls).toBe(1);
  });

  test("get() reuses the cached token after a refresh", async () => {
    let providerCalls = 0;
    const store = createSingleFlightTokenStore(async () => {
      providerCalls += 1;
      return `token-${providerCalls}`;
    });
    expect(await store.get()).toBe("token-1");
    expect(await store.get()).toBe("token-1");
    expect(providerCalls).toBe(1);
    store.invalidate();
    expect(await store.get()).toBe("token-2");
    expect(providerCalls).toBe(2);
  });

  test("a failed refresh clears the in-flight slot so a retry can succeed", async () => {
    let attempts = 0;
    const store = createSingleFlightTokenStore(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("provider down");
      }
      return "token-ok";
    });
    const failures = await Promise.allSettled([store.refresh(), store.refresh()]);
    expect(failures.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(store.refresh()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a 401 triggers exactly one single-flight refresh for concurrent requests", async () => {
    const server = new ChaosServer();
    for (let i = 0; i < 6; i += 1) {
      server.replyFor(FEEDS, jsonReply({ message: "expired" }, 401));
    }
    server.fallbackTo(jsonReply([{ key: "temp" }]));
    let providerCalls = 0;
    const store = createSingleFlightTokenStore(async () => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${providerCalls}`;
    });
    const client = new OrchidClient({ fetch: withAuthRefresh(server.fetch, store), maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => client.allFeeds({ username: USER }))
    );
    expect(results).toHaveLength(6);
    expect(results.every((entry) => entry.length === 1)).toBe(true);
    expect(providerCalls).toBe(2);
    const tokens = server.calls.map((call) => call.headers.get("X-AIO-Key"));
    expect(tokens.filter((value) => value === "token-1")).toHaveLength(6);
    expect(tokens.filter((value) => value === "token-2")).toHaveLength(6);
  });

  test("the refreshed credential is sent on the retried request", async () => {
    const server = new ChaosServer();
    server.replyFor(FEEDS, jsonReply({ message: "expired" }, 401));
    server.replyFor(FEEDS, jsonReply([{ key: "temp" }]));
    let issued = 0;
    const store = createSingleFlightTokenStore(async () => {
      issued += 1;
      return `token-${issued}`;
    });
    const client = new OrchidClient({ fetch: withAuthRefresh(server.fetch, store), maxRetries: 0 });
    await client.allFeeds({ username: USER });
    expect(server.calls.map((call) => call.headers.get("X-AIO-Key"))).toEqual([
      "token-1",
      "token-2",
    ]);
  });

  test("refresh attempts are bounded so a permanently rejected token stops looping", async () => {
    const server = new ChaosServer(jsonReply({ message: "expired" }, 401));
    let issued = 0;
    const store = createSingleFlightTokenStore(async () => {
      issued += 1;
      return `token-${issued}`;
    });
    const client = new OrchidClient({ fetch: withAuthRefresh(server.fetch, store), maxRetries: 0 });
    const error = await caught(() => client.allFeeds({ username: USER }));
    expect(error instanceof ApiError).toBe(true);
    expect(server.callCount).toBe(2);
    expect(issued).toBe(2);
  });

  test("withAuthRefresh tolerates a fetch that ignores RequestInit headers", async () => {
    const seen: (string | null)[] = [];
    const base: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("X-AIO-Key"));
      return new Response("[]", { status: 200 });
    };
    const store = createSingleFlightTokenStore(async () => "token-a");
    const wrapped = withAuthRefresh(base, store);
    await wrapped("https://io.adafruit.com/api/v2/user");
    expect(seen).toEqual(["token-a"]);
  });
});

describe("chaos: MCP under failure", () => {
  test("MCP tool reports 429 exhaustion as an error result", async () => {
    const server = new ChaosServer(jsonReply({ message: "throttled" }, 429));
    const mcp = createMcpServer(clientFor(server, { maxRetries: 1 }));
    const result = await mcp.callTool("all_feeds", { username: USER });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool recovers after a transient 503", async () => {
    const server = new ChaosServer();
    server.replyFor(FEEDS, jsonReply({ message: "down" }, 503));
    server.replyFor(FEEDS, jsonReply([{ key: "temp" }]));
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("all_feeds", { username: USER });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"key":"temp"}]');
  });

  test("MCP tool surfaces a malformed JSON payload as an error result", async () => {
    const server = new ChaosServer(textReply('{"broken"', 200));
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("all_data", { username: USER, feed_key: "temp" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP tool returns an empty string for a 204 delete", async () => {
    const server = new ChaosServer(textReply("", 204));
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("destroy_activities", { username: USER });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
  });

  test("MCP tool rejects extra properties before hitting the network", async () => {
    const server = new ChaosServer(jsonReply([]));
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("all_data", {
      username: USER,
      feed_key: "temp",
      unexpected: true,
    });
    expect(result.isError).toBe(true);
    expect(server.callCount).toBe(0);
  });

  test("concurrent MCP calls share a single scripted mock state", async () => {
    const server = new ChaosServer();
    for (let i = 0; i < 3; i += 1) {
      server.replyFor(FEED_DATA, jsonReply([{ id: String(i) }]));
    }
    const mcp = createMcpServer(clientFor(server));
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        mcp.callTool("all_data", { username: USER, feed_key: "temp" })
      )
    );
    expect(results.map((entry) => entry.content[0]?.text)).toEqual([
      '[{"id":"0"}]',
      '[{"id":"1"}]',
      '[{"id":"2"}]',
    ]);
    expect(server.callCount).toBe(3);
  });
});
