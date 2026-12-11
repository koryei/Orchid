import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type NetworkWatcher,
  type NetworkWatcherParams,
  type PacketCaptureParams,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "subid";
const RG = "rg1";
const WATCHER_NAME = "nw1";
const CAPTURE_NAME = "pc1";
const WATCHER_PARAMS: NetworkWatcherParams = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  networkWatcherName: WATCHER_NAME,
};
const CAPTURE_PARAMS: PacketCaptureParams = { ...WATCHER_PARAMS, packetCaptureName: CAPTURE_NAME };
const WATCHER: NetworkWatcher = { name: WATCHER_NAME, location: "eastus" };

interface Call {
  url: URL;
  method: string;
  signal: AbortSignal | undefined;
}

/** Deterministic stateful mock HTTP server: a scripted queue of responses. */
function statefulServer(
  script: readonly ((call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>)[]
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", signal: init?.signal ?? undefined });
    const step = script[Math.min(calls.length - 1, script.length - 1)];
    if (!step) {
      throw new Error("empty script");
    }
    return step(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("honours a numeric Retry-After header in seconds before retrying", async () => {
    const { fetch, calls } = statefulServer([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }),
      () => json(WATCHER),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const started = performance.now();
    const result = await client.networkWatchersGet(WATCHER_PARAMS);
    expect(result.name).toBe(WATCHER_NAME);
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const { fetch, calls } = statefulServer([
      () => json({ code: "TooManyRequests" }, 429),
      () => json({ code: "TooManyRequests" }, 429),
      () => json(WATCHER),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.networkWatchersGet(WATCHER_PARAMS);
    expect(result.name).toBe(WATCHER_NAME);
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError 429 once the retry budget is exhausted", async () => {
    const { fetch, calls } = statefulServer([() => json({ code: "TooManyRequests" }, 429)]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.networkWatchersListAll(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(3);
  });

  test("caps a hostile Retry-After at two seconds instead of stalling", async () => {
    const { fetch, calls } = statefulServer([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "3600" }),
      () => json(WATCHER),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1 });
    const started = performance.now();
    await client.networkWatchersGet(WATCHER_PARAMS);
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(3_500);
  });

  test("ignores a non-numeric Retry-After header", async () => {
    const { fetch, calls } = statefulServer([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      () => json(WATCHER),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers on the next attempt`, async () => {
      const { fetch, calls } = statefulServer([
        () => json({ code: `${status}` }, status),
        () => json(WATCHER),
      ]);
      const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
      const result = await client.networkWatchersGet(WATCHER_PARAMS);
      expect(result.name).toBe(WATCHER_NAME);
      expect(calls).toHaveLength(2);
    });
  }

  test("surfaces the last 504 body when every attempt fails", async () => {
    const { fetch, calls } = statefulServer([() => json({ code: "GatewayTimeout" }, 504)]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.packetCapturesList(WATCHER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ code: "GatewayTimeout" });
    }
    expect(calls).toHaveLength(2);
  });

  test("retries a network-level socket failure then succeeds", async () => {
    const { fetch, calls } = statefulServer([
      () => {
        throw new Error("ECONNRESET");
      },
      () => json(WATCHER),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 400 responses", async () => {
    const { fetch, calls } = statefulServer([() => json({ code: "BadRequest" }, 400)]);
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hung request when the per-attempt timeout elapses", async () => {
    const { fetch } = statefulServer([
      (_call, _url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    ]);
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("aborted");
  });

  test("propagates an externally aborted signal to the in-flight request", async () => {
    const controller = new AbortController();
    const { fetch, calls } = statefulServer([
      (_call, _url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          controller.abort();
        }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls[0]?.signal?.aborted).toBe(true);
  });

  test("a fast response wins over the timeout timer", async () => {
    const { fetch } = statefulServer([() => json(WATCHER)]);
    const client = new OrchidClient({ fetch, timeoutMs: 1_000, maxRetries: 0 });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).resolves.toEqual(WATCHER);
  });
});

describe("chaos: malformed payloads and empty responses", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = statefulServer([() => new Response('{"value":[', { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("returns the raw text body for a non-OK malformed response", async () => {
    const { fetch } = statefulServer([() => new Response("<html>bad gateway</html>", { status: 500 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.networkWatchersGet(WATCHER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("treats an empty 204 response as undefined", async () => {
    const { fetch } = statefulServer([() => empty(204)]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersDelete(WATCHER_PARAMS)).resolves.toBeUndefined();
  });

  test("treats an empty body on 200 as undefined", async () => {
    const { fetch } = statefulServer([() => new Response("", { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.packetCapturesStop(CAPTURE_PARAMS)).resolves.toBeUndefined();
  });

  test("reports malformed JSON as an MCP tool error", async () => {
    const { fetch } = statefulServer([() => new Response("{oops", { status: 200 })]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("network_watchers_get", WATCHER_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});

describe("chaos: concurrent single-flight OAuth refresh", () => {
  test("collapses 16 concurrent refreshes into one token mint", async () => {
    let refreshes = 0;
    const { fetch } = statefulServer([() => json(WATCHER)]);
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 10);
        });
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 16 }, () => client.networkWatchersGet(WATCHER_PARAMS))
    );
    expect(results).toHaveLength(16);
    expect(refreshes).toBe(1);
  });

  test("retries the refresh after a failed mint instead of caching the failure", async () => {
    let attempts = 0;
    const { fetch } = statefulServer([() => json(WATCHER)]);
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).rejects.toThrow("refresh failed");
    await expect(client.networkWatchersGet(WATCHER_PARAMS)).resolves.toEqual(WATCHER);
    expect(attempts).toBe(2);
  });

  test("serialises refreshes across sequential request waves", async () => {
    let refreshes = 0;
    const { fetch } = statefulServer([() => json(WATCHER)]);
    const client = new OrchidClient({
      fetch,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 5 }, () => client.networkWatchersGet(WATCHER_PARAMS)));
    expect(refreshes).toBe(1);
    await Promise.all(Array.from({ length: 5 }, () => client.networkWatchersGet(WATCHER_PARAMS)));
    expect(refreshes).toBe(2);
  });

  test("keeps a static token source free of refresh accounting", async () => {
    const { fetch, calls } = statefulServer([() => json(WATCHER)]);
    const client = new OrchidClient({ fetch, accessToken: "static-token" });
    await Promise.all([client.networkWatchersGet(WATCHER_PARAMS), client.networkWatchersGet(WATCHER_PARAMS)]);
    expect(calls).toHaveLength(2);
  });

  test("does not leak a token minted for one client into another", async () => {
    const { fetch } = statefulServer([() => json(WATCHER)]);
    const first = new OrchidClient({ fetch, accessToken: () => "token-a" });
    const second = new OrchidClient({ fetch, accessToken: () => "token-b" });
    const [a, b] = await Promise.all([first.networkWatchersGet(WATCHER_PARAMS), second.networkWatchersGet(WATCHER_PARAMS)]);
    expect(a.name).toBe(WATCHER_NAME);
    expect(b.name).toBe(WATCHER_NAME);
  });
});
