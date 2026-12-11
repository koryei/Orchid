import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  createTokenProvider,
  type ExpressRouteCircuitStats,
  type FetchLike,
  type TokenProvider,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "sub";
const RG = "rg1";
const CIRCUIT = "circuitName";
const PEERING = "AzurePrivatePeering";

const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 537408,
  primarybytesOut: 44032550,
  secondarybytesIn: 0,
  secondarybytesOut: 39002500,
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** A fetch that never settles until its abort signal fires. */
function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === null || signal === undefined) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted before start"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted by signal")), { once: true });
    });
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let settle: (value: T) => void = () => undefined;
  let fail: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  return {
    promise,
    resolve: (value: T) => settle(value),
    reject: (error: unknown) => fail(error),
  };
}

function circuitParams(): { subscriptionId: string; resourceGroupName: string; circuitName: string } {
  return { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT };
}

describe("chaos: 429 rate limiting", () => {
  test("retries after Retry-After delta-seconds and then succeeds", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json(STATS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
    expect(calls).toHaveLength(2);
  });

  test("retries after an HTTP-date Retry-After that already elapsed", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": past }) : json(STATS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError 429 with the parsed body once retries are exhausted", async () => {
    const { fetch, calls } = recordingFetch(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(calls).toHaveLength(3);
  });

  test("backs off exponentially when Retry-After is absent", async () => {
    const { fetch, calls } = recordingFetch(() => json({ message: "throttled" }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 10, maxRetries: 2 });
    const started = Date.now();
    await client.expressRouteCircuitsGetStats(circuitParams()).catch(() => undefined);
    const elapsed = Date.now() - started;
    expect(calls).toHaveLength(3);
    expect(elapsed).toBeGreaterThanOrEqual(25);
  });

  test("caps an absurd Retry-After at the maximum backoff", async () => {
    const { fetch } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "3600" }) : json(STATS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1_800);
    expect(elapsed).toBeLessThan(4_000);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      const { fetch, calls } = recordingFetch((_url, _init, call) =>
        call === 1 ? json({ message: "gateway" }, status) : json(STATS)
      );
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
      expect(calls).toHaveLength(2);
    });
  }

  test("gives up after a mixed 502/503/504 storm", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = recordingFetch((_url, _init, call) => json({ message: "down" }, statuses[call - 1] ?? 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });

  test("retries a network failure and then succeeds", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new TypeError("fetch failed");
      }
      return json(STATS);
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
    expect(attempt).toBe(2);
  });

  test("rethrows the last transport error when retries are exhausted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
    if (error instanceof TypeError) {
      expect(error.message).toBe("socket hang up");
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a stalled attempt and raises TimeoutError", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.message).toContain("timed out");
    }
  });

  test("retries after a timeout and then succeeds", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = (input, init) => {
      attempt += 1;
      if (attempt === 1) {
        return hangingFetch()(input, init);
      }
      return Promise.resolve(json(STATS));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
    expect(attempt).toBe(2);
  });

  test("honours a caller signal that is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = recordingFetch(() => json(STATS));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client
      .expressRouteCircuitsGetStats(circuitParams(), { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("aborts the backoff sleep when the caller cancels", async () => {
    const controller = new AbortController();
    const { fetch } = recordingFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 200, maxRetries: 3 });
    const pending = client.expressRouteCircuitsGetStats(circuitParams(), { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
  });

  test("aborts an in-flight attempt when the caller cancels", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.expressRouteCircuitsGetStats(circuitParams(), { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = recordingFetch(() => new Response('{"value":[', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.expressRouteCircuitsListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"value":[');
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const { fetch } = recordingFetch(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.expressRouteCircuitsListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.expressRouteCircuitsDelete(circuitParams())
    ).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    const { fetch } = recordingFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toBeUndefined();
  });

  test("preserves an explicit JSON null body", async () => {
    const { fetch } = recordingFetch(() => new Response("null", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toBeNull();
  });

  test("parses JSON even when the content type is missing", async () => {
    const { fetch } = recordingFetch(() => new Response(JSON.stringify(STATS), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).resolves.toEqual(STATS);
  });

  test("does not retry a malformed success payload", async () => {
    const { fetch, calls } = recordingFetch(() => new Response("{oops", { status: 200 }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await client.expressRouteCircuitsGetStats(circuitParams()).catch(() => undefined);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("collapses concurrent 401 refreshes into a single token request", async () => {
    const gate = deferred<string>();
    let tokenRequests = 0;
    const provider: TokenProvider = createTokenProvider({
      initialToken: "stale",
      fetchToken: () => {
        tokenRequests += 1;
        return gate.promise;
      },
    });
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer stale") {
        return json({ code: "ExpiredAuthenticationToken" }, 401);
      }
      return json(STATS);
    };
    const client = new OrchidClient({ fetch: fetchImpl, tokenProvider: provider, maxRetries: 0 });
    const pending = Promise.all([
      client.expressRouteCircuitsGetStats(circuitParams()),
      client.expressRouteCircuitsGetStats(circuitParams()),
      client.expressRouteCircuitsGetStats(circuitParams()),
      client.expressRouteCircuitsGetStats(circuitParams()),
      client.expressRouteCircuitsGetStats(circuitParams()),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(tokenRequests).toBe(1);
    gate.resolve("fresh");
    const results = await pending;
    expect(results).toHaveLength(5);
    expect(results.every((entry) => entry.primarybytesIn === STATS.primarybytesIn)).toBe(true);
  });

  test("shares a single initial token fetch between concurrent callers", async () => {
    const gate = deferred<string>();
    let tokenRequests = 0;
    const provider: TokenProvider = createTokenProvider({
      fetchToken: () => {
        tokenRequests += 1;
        return gate.promise;
      },
    });
    const first = provider.getToken();
    const second = provider.getToken();
    const third = provider.getToken();
    expect(tokenRequests).toBe(1);
    gate.resolve("token-1");
    expect(await Promise.all([first, second, third])).toEqual(["token-1", "token-1", "token-1"]);
    expect(await provider.getToken()).toBe("token-1");
    expect(tokenRequests).toBe(1);
  });

  test("does not refresh again when a newer token is already cached", async () => {
    let tokenRequests = 0;
    const provider = createTokenProvider({
      initialToken: "stale",
      fetchToken: () => {
        tokenRequests += 1;
        return Promise.resolve(`token-${tokenRequests}`);
      },
    });
    expect(await provider.refresh("stale")).toBe("token-1");
    expect(await provider.refresh("stale")).toBe("token-1");
    expect(tokenRequests).toBe(1);
  });

  test("only refreshes once per request and then reports the 401", async () => {
    let tokenRequests = 0;
    const provider = createTokenProvider({
      initialToken: "stale",
      fetchToken: () => {
        tokenRequests += 1;
        return Promise.resolve(`token-${tokenRequests}`);
      },
    });
    const { fetch, calls } = recordingFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, tokenProvider: provider, maxRetries: 2 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(tokenRequests).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("propagates a refresh failure and clears the in-flight slot", async () => {
    let tokenRequests = 0;
    const provider = createTokenProvider({
      initialToken: "stale",
      fetchToken: () => {
        tokenRequests += 1;
        if (tokenRequests === 1) {
          return Promise.reject(new Error("token endpoint unavailable"));
        }
        return Promise.resolve("fresh");
      },
    });
    const { fetch } = recordingFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("token endpoint unavailable");
    }
    expect(await provider.refresh("stale")).toBe("fresh");
    expect(tokenRequests).toBe(2);
  });
});

describe("chaos: MCP surface", () => {
  test("reports a timeout as an MCP error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 }));
    const result = await server.callTool("express_route_circuits_get_stats", circuitParams());
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("serializes an empty 204 as null", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch(() => new Response(null, { status: 204 })).fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuit_authorizations_delete");
    if (!tool) {
      throw new Error("authorization delete tool missing");
    }
    const result = await tool.handler({ ...circuitParams(), authorizationName: "auth1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("rejects unknown keys and wrong types in tool input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => json(STATS)).fetch }));
    const extra = await server.callTool("express_route_circuits_get_stats", { ...circuitParams(), bogus: 1 });
    expect(extra.isError).toBe(true);
    expect(extra.content[0]?.text).toContain("Invalid input");
    const wrongType = await server.callTool("express_route_circuits_get_stats", { ...circuitParams(), circuitName: 7 });
    expect(wrongType.isError).toBe(true);
    expect(wrongType.content[0]?.text).toContain("Invalid input");
  });

  test("prefixes HTTP failures with the status code", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: recordingFetch(() => json({ code: "Forbidden" }, 403)).fetch, maxRetries: 0 })
    );
    const result = await server.callTool("express_route_circuits_get_stats", circuitParams());
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("dispatching a peering stats tool keeps 100% path parity", async () => {
    const { fetch, calls } = recordingFetch(() => json(STATS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get_peering_stats");
    if (!tool) {
      throw new Error("peering stats tool missing");
    }
    const result = await tool.handler({ ...circuitParams(), peeringName: PEERING });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/peerings/${PEERING}/stats`)).toBe(true);
  });
});
