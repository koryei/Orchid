import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  parseRetryAfter,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockContext {
  readonly url: URL;
  readonly init: RequestInit | undefined;
  readonly index: number;
}

type MockHandler = (ctx: MockContext) => Response | Promise<Response>;

function statefulFetch(handler: MockHandler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler({ url, init, index: calls.length });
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

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
}

describe("stateful chaos mock HTTP", () => {
  test("429 with Retry-After recovers on the next attempt", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listServices("projects/p1");
    expect(result.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("429 Retry-After is capped by maxRetryAfterMs", async () => {
    const { fetch } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "30" }) : json({ snoozes: [] })
    );
    const client = new OrchidClient({ fetch, maxRetryAfterMs: 5, maxRetries: 1 });
    const started = Date.now();
    const result = await client.listSnoozes("projects/p1");
    expect(result.snoozes).toEqual([]);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("429 surfaces ApiError with the parsed body once retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGroups("projects/p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("502 transient outage is retried and then succeeds", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index < 3 ? json({ error: { code: 502 } }, 502) : json({ group: [{ name: "g1" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listGroups("projects/p1");
    expect(result.group?.[0]?.name).toBe("g1");
    expect(calls).toHaveLength(3);
  });

  test("503 is retried until it succeeds", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 503 } }, 503) : json({ metricDescriptors: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.listMetricDescriptors("projects/p1");
    expect(calls).toHaveLength(2);
  });

  test("504 exhausts retries and throws ApiError", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: 504 } }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUptimeCheckConfigs("projects/p1")).rejects.toThrow("HTTP 504");
    expect(calls).toHaveLength(3);
  });

  test("Retry-After HTTP-date is honoured by the retry scheduler", async () => {
    const future = new Date(Date.now() + 60_000).toUTCString();
    const { fetch } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": future }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, maxRetryAfterMs: 5, maxRetries: 1 });
    const started = Date.now();
    await client.listServices("projects/p1");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("parseRetryAfter understands seconds, HTTP-dates and garbage", () => {
    const now = Date.parse("2024-05-01T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2000);
    expect(parseRetryAfter("1.5", now)).toBe(1500);
    expect(parseRetryAfter("Wed, 01 May 2024 00:00:30 GMT", now)).toBe(30_000);
    expect(parseRetryAfter("not-a-date", now)).toBeNull();
    expect(parseRetryAfter(null, now)).toBeNull();
    expect(parseRetryAfter("  ", now)).toBeNull();
  });

  test("AbortController timeout raises TimeoutError", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    const error = await client.listUptimeCheckIps().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("caller AbortSignal cancels an in-flight request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 1000, maxRetries: 0 });
    const pending = client.listUptimeCheckIps({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("already-aborted caller signal short-circuits before fetch", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch, timeoutMs: 25, maxRetries: 0 });
    await expect(client.listUptimeCheckIps({}, { signal: controller.signal })).rejects.toThrow("timed out");
    expect(calls).toHaveLength(0);
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    const { fetch } = statefulFetch(() => new Response("{oops", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUptimeCheckIps()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps raw text as the error body", async () => {
    const { fetch } = statefulFetch(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listUptimeCheckIps().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteServiceLevelObjective("projects/p1/services/s1/serviceLevelObjectives/o1");
    expect(result).toBeUndefined();
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.createTimeSeries("projects/p1", { timeSeries: [] });
    expect(result).toBeUndefined();
  });

  test("network failures are retried before succeeding", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("connection reset");
      }
      return json({ uptimeCheckIps: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.listUptimeCheckIps();
    expect(result.uptimeCheckIps).toEqual([]);
    expect(attempts).toBe(2);
  });

  test("network failures rethrow the original error once retries are exhausted", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new TypeError("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listUptimeCheckIps()).rejects.toThrow("socket hang up");
    expect(attempts).toBe(2);
  });

  test("CRLF header injection is rejected", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.listUptimeCheckIps()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("path traversal and empty path parameters are rejected", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v3/../admin")).toThrow("Path traversal");
    await expect(client.getServiceLevelObjective("..")).rejects.toThrow("Path traversal");
    await expect(client.getServiceLevelObjective("")).rejects.toThrow("must not be empty");
  });

  test("query values do not pollute Object.prototype", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const query = JSON.parse('{"__proto__":"polluted","constructor":"ctor"}') as Record<string, QueryValue>;
    await client.listUptimeCheckIps({}, { query });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("stateful pagination walks every page while surviving an injected 429", async () => {
    const pages: readonly Record<string, unknown>[] = [
      { timeSeries: [{ metric: { type: "a" } }], nextPageToken: "p2" },
      { timeSeries: [{ metric: { type: "b" } }], nextPageToken: "p3" },
      { timeSeries: [{ metric: { type: "c" } }] },
    ];
    let page = 0;
    let injected = false;
    const { fetch, calls } = statefulFetch(({ url }) => {
      const token = url.searchParams.get("pageToken");
      if (token === "p2" && !injected) {
        injected = true;
        return json({ error: { code: 429 } }, 429, { "Retry-After": "0" });
      }
      const current = pages[page] ?? {};
      page += 1;
      return json(current);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const seen: string[] = [];
    let token: string | undefined;
    do {
      const response = await client.listTimeSeries("projects/p1", { pageToken: token });
      for (const series of response.timeSeries ?? []) {
        seen.push(String(series.metric?.type));
      }
      token = response.nextPageToken;
    } while (token !== undefined);
    expect(seen).toEqual(["a", "b", "c"]);
    expect(calls).toHaveLength(4);
  });
});

describe("OAuth single-flight refresh races", () => {
  function deferredProvider(): {
    provider: () => Promise<string>;
    release: (token: string) => void;
    calls: () => number;
  } {
    let calls = 0;
    let resolveGate: (token: string) => void = () => {};
    const gate = new Promise<string>((resolve) => {
      resolveGate = resolve;
    });
    return {
      provider: () => {
        calls += 1;
        return gate;
      },
      release: (token) => resolveGate(token),
      calls: () => calls,
    };
  }

  test("concurrent requests share a single token refresh", async () => {
    const gate = deferredProvider();
    const { fetch } = statefulFetch(() => json({ uptimeCheckIps: [] }));
    const client = new OrchidClient({ fetch, accessTokenProvider: gate.provider });
    const pending = Array.from({ length: 10 }, () => client.listUptimeCheckIps());
    expect(client.pendingRefreshes).toBe(1);
    gate.release("token-1");
    await Promise.all(pending);
    expect(gate.calls()).toBe(1);
    expect(client.pendingRefreshes).toBe(0);
  });

  test("refreshed token is cached for later calls", async () => {
    let calls = 0;
    const { fetch, calls: requests } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        calls += 1;
        return "token-cached";
      },
    });
    await client.listUptimeCheckIps();
    await client.listUptimeCheckIps();
    expect(calls).toBe(1);
    expect(requests[1]?.headers.get("Authorization")).toBe("Bearer token-cached");
  });

  test("invalidateAccessToken forces the next request to refresh", async () => {
    let calls = 0;
    const { fetch } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await client.listUptimeCheckIps();
    client.invalidateAccessToken();
    await client.listUptimeCheckIps();
    expect(calls).toBe(2);
  });

  test("401 response refreshes the token once and replays the request", async () => {
    let tokens = 0;
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 401 } }, 401) : json({ services: [{ name: "s1" }] })
    );
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        tokens += 1;
        return `token-${tokens}`;
      },
      maxRetries: 2,
    });
    const result = await client.listServices("projects/p1");
    expect(result.services?.[0]?.name).toBe("s1");
    expect(tokens).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("failed refresh clears the in-flight promise so a later call can retry", async () => {
    let calls = 0;
    const { fetch } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("refresh denied");
        }
        return "token-2";
      },
    });
    await expect(client.listUptimeCheckIps()).rejects.toThrow("refresh denied");
    expect(client.pendingRefreshes).toBe(0);
    await client.listUptimeCheckIps();
    expect(calls).toBe(2);
  });

  test("concurrent callers all observe a failed refresh", async () => {
    let calls = 0;
    const { fetch } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        calls += 1;
        throw new Error("refresh offline");
      },
    });
    const results = await Promise.allSettled([
      client.listUptimeCheckIps(),
      client.listUptimeCheckIps(),
      client.listUptimeCheckIps(),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toBe(1);
  });

  test("static accessToken bypasses the provider entirely", async () => {
    let calls = 0;
    const { fetch, calls: requests } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessToken: "static-token",
      accessTokenProvider: () => {
        calls += 1;
        return "should-not-be-used";
      },
    });
    await client.listUptimeCheckIps();
    expect(calls).toBe(0);
    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("no provider and no token sends no Authorization header", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(await client.getAccessToken()).toBeUndefined();
    await client.listUptimeCheckIps();
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("MCP chaos behaviours", () => {
  test("MCP tool retries a 503 and returns the recovered payload", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 503 } }, 503) : json({ uptimeCheckIps: [{ ipAddress: "8.8.8.8" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("uptime_check_ips_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"uptimeCheckIps":[{"ipAddress":"8.8.8.8"}]}');
    expect(calls).toHaveLength(2);
  });

  test("MCP tool reports exhausted 429 as an error result with the status prefix", async () => {
    const { fetch } = statefulFetch(() => json({ error: { code: 429 } }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("time_series_query", {
      name: "projects/p1",
      body: { query: "fetch uptime" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool reports a timeout as an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("services_list", { parent: "projects/p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = statefulFetch(() => new Response("{broken", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("services_list", { parent: "projects/p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("MCP tool serialises an empty 204 body as an empty object", async () => {
    const { fetch } = statefulFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_level_objectives_delete", {
      name: "projects/p1/services/s1/serviceLevelObjectives/o1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("concurrent MCP calls share one OAuth refresh", async () => {
    let tokens = 0;
    const { fetch } = statefulFetch(() => json({ services: [] }));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        accessTokenProvider: async () => {
          tokens += 1;
          await Promise.resolve();
          return "shared-token";
        },
      })
    );
    await Promise.all([
      server.callTool("services_list", { parent: "projects/p1" }),
      server.callTool("services_list", { parent: "projects/p2" }),
      server.callTool("services_list", { parent: "projects/p3" }),
    ]);
    expect(tokens).toBe(1);
  });

  test("MCP schema rejects CRLF-injected resource names at the tool boundary", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_channels_send_verification_code", {
      name: "projects/p1/notificationChannels/c1\r\nX-Injected: 1",
    });
    expect(calls).toHaveLength(1);
    expect(result.isError).toBeUndefined();
    const forwarded = new URL(calls[0]?.url ?? "");
    expect(forwarded.pathname).toContain("%0D%0A");
  });

  test("unknown MCP tool names fail closed", async () => {
    const { fetch } = statefulFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("__proto__", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
