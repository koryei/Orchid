import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, retryAfterMs, type Credentials, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Call {
  readonly url: URL;
  readonly headers: Headers;
  readonly signal: AbortSignal | null;
}

interface Harness {
  readonly fetch: FetchLike;
  readonly calls: Call[];
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function scriptedFetch(script: (call: Call, index: number) => Response | Promise<Response>): Harness {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: Call = {
      url,
      headers: new Headers(init?.headers),
      signal: init?.signal ?? null,
    };
    calls.push(call);
    return script(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      if (init?.signal?.aborted === true) {
        reject(new Error("The operation was aborted"));
        return;
      }
      init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")), {
        once: true,
      });
    });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RESULTS_PAGE = { total: 0, limit: 25, skip: 0, query: [] };

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("honours a Retry-After delta-seconds header before retrying", async () => {
    const { fetch, calls } = scriptedFetch((_call, index) =>
      index === 1 ? jsonResponse({ detail: "slow down" }, 429, { "Retry-After": "1" }) : jsonResponse(RESULTS_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    const page = await client.listResults();
    const elapsed = Date.now() - started;
    expect(page.total).toBe(0);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("falls back to exponential base delay when Retry-After is zero or absent", async () => {
    const { fetch, calls } = scriptedFetch((_call, index) => {
      if (index === 1) {
        return jsonResponse({ detail: "slow down" }, 429, { "Retry-After": "0" });
      }
      if (index === 2) {
        return jsonResponse({ detail: "slow down" }, 429);
      }
      return jsonResponse(RESULTS_PAGE);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 5, maxRetries: 3 });
    const page = await client.listResults();
    expect(page.total).toBe(0);
    expect(calls).toHaveLength(3);
  });

  test("parses Retry-After deltas, HTTP dates, jitter, negatives and garbage", () => {
    expect(retryAfterMs(null)).toBeNull();
    expect(retryAfterMs("")).toBeNull();
    expect(retryAfterMs("2")).toBe(2000);
    expect(retryAfterMs("0")).toBeNull();
    expect(retryAfterMs("-5")).toBeNull();
    expect(retryAfterMs("not-a-number")).toBeNull();
    expect(retryAfterMs(new Date(Date.now() - 60_000).toUTCString())).toBeNull();
    const future = retryAfterMs(new Date(Date.now() + 30_000).toUTCString());
    expect(future).not.toBeNull();
    expect(future ?? 0).toBeGreaterThan(0);
    expect(future ?? 0).toBeLessThanOrEqual(30_000);
  });

  test("exhausted 429 retries surface ApiError with status and decoded body", async () => {
    const { fetch, calls } = scriptedFetch(() =>
      jsonResponse({ detail: "rate limited", retry_after: 30 }, 429, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCourses().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ detail: "rate limited", retry_after: 30 });
    }
    expect(calls).toHaveLength(2);
  });

  test("429 with a malformed JSON body still retries and then succeeds", async () => {
    const { fetch, calls } = scriptedFetch((_call, index) =>
      index === 1 ? textResponse('{"detail": "slow', 429, { "Retry-After": "0" }) : jsonResponse(RESULTS_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.listResults();
    expect(page.total).toBe(0);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 gateway failure and recovers", async () => {
    const { fetch, calls } = scriptedFetch((_call, index) =>
      index === 1 ? jsonResponse({ detail: "bad gateway" }, 502) : jsonResponse([{ region: "GB", region_code: "gb" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const regions = await client.listRegions();
    expect(regions).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 twice before recovering on the third attempt", async () => {
    const { fetch, calls } = scriptedFetch((_call, index) =>
      index <= 2 ? jsonResponse({ detail: "unavailable" }, 503) : jsonResponse(RESULTS_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.listResults();
    expect(page.total).toBe(0);
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 timeout and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = scriptedFetch(() => jsonResponse({ detail: "gateway timeout" }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getResult("race_1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });

  test("retries a rejected network promise and then recovers", async () => {
    const { fetch, calls } = scriptedFetch((_call, index) => {
      if (index === 1) {
        throw new Error("socket hang up");
      }
      return jsonResponse(RESULTS_PAGE);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const page = await client.listResults();
    expect(page.total).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("surfaces the network error after retries are exhausted and redacts secrets", async () => {
    const failing: FetchLike = () => Promise.reject(new Error("boom for user:s3cret"));
    const client = new OrchidClient({
      fetch: failing,
      username: "user",
      password: "s3cret",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("s3cret");
    expect(message).toContain("[REDACTED]");
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("Request timed out after 10ms");
  });

  test("caller abort during backoff sleep cancels the wait immediately", async () => {
    const controller = new AbortController();
    const { fetch, calls } = scriptedFetch(() => jsonResponse({ detail: "slow down" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 5_000, maxRetries: 3 });
    const started = Date.now();
    const pending = client.listRegions({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    const elapsed = Date.now() - started;
    expect(error instanceof Error).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
  });

  test("a pre-aborted signal never reaches fetch", async () => {
    const { fetch, calls } = scriptedFetch(() => jsonResponse([]));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const error = await client.listRegions({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("abort during an in-flight request is not retried", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch(), maxRetries: 3, timeoutMs: 5_000 });
    const pending = client.listRegions({ signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error instanceof Error ? error.message : "").toLowerCase()).toContain("abort");
  });
});

describe("chaos: malformed JSON, truncated streams and empty bodies", () => {
  test("malformed JSON on a successful response raises ApiError with the raw body", async () => {
    const { fetch } = scriptedFetch(() => textResponse("{not-json", 200));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("a truncated ReadableStream body surfaces as an error after retries", async () => {
    const encoder = new TextEncoder();
    const { fetch, calls } = scriptedFetch(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('{"courses": ['));
          controller.error(new Error("connection reset"));
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCourses().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error instanceof Error ? error.message : "").length).toBeGreaterThan(0);
    expect(calls).toHaveLength(2);
  });

  test("an empty 204 response resolves to null instead of undefined", async () => {
    const { fetch } = scriptedFetch(() => emptyResponse(204));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.meetEntries("meet_1");
    expect(result).toBeNull();
  });

  test("an empty 200 body resolves to null", async () => {
    const { fetch } = scriptedFetch(() => textResponse("", 200));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.racePro("race_1");
    expect(result).toBeNull();
  });

  test("an error status with an empty body keeps the status and an undefined body", async () => {
    const { fetch } = scriptedFetch(() => emptyResponse(500));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBeUndefined();
    }
  });
});

describe("chaos: OAuth refresh single-flight races", () => {
  test("twenty concurrent calls share exactly one credential refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = scriptedFetch(() => jsonResponse([]));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshCredentials: async (): Promise<Credentials> => {
        refreshes += 1;
        const issued = refreshes;
        await delay(10);
        return { username: `user${issued}`, password: `pass${issued}` };
      },
    });
    await Promise.all(Array.from({ length: 20 }, () => client.listRegions()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(20);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user1:pass1")}`);
    }
  });

  test("a refresh returning null omits the Authorization header", async () => {
    let refreshes = 0;
    const { fetch, calls } = scriptedFetch(() => jsonResponse([]));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshCredentials: async (): Promise<Credentials | null> => {
        refreshes += 1;
        return null;
      },
    });
    await client.listRegions();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("a failed refresh resets single-flight so the next wave retries it", async () => {
    let refreshes = 0;
    let failing = true;
    const { fetch } = scriptedFetch(() => jsonResponse([]));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshCredentials: async (): Promise<Credentials> => {
        refreshes += 1;
        if (failing) {
          throw new Error("refresh endpoint unavailable");
        }
        return { username: "user", password: "pass" };
      },
    });
    const firstWave = await Promise.allSettled([client.listRegions(), client.listRegions()]);
    expect(firstWave.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
    failing = false;
    const secondWave = await Promise.all([client.listRegions(), client.listRegions()]);
    expect(secondWave).toHaveLength(2);
    expect(refreshes).toBe(2);
  });

  test("a retried 429 request reuses the credential instead of refreshing per attempt", async () => {
    let refreshes = 0;
    const { fetch, calls } = scriptedFetch((_call, index) =>
      index === 1 ? jsonResponse({ detail: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse(RESULTS_PAGE)
    );
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      refreshCredentials: async (): Promise<Credentials> => {
        refreshes += 1;
        return { username: "user", password: "pass" };
      },
    });
    await client.listResults();
    expect(calls).toHaveLength(2);
    expect(refreshes).toBe(1);
  });

  test("concurrent MCP tool calls share one refresh while dispatching", async () => {
    let refreshes = 0;
    const { fetch, calls } = scriptedFetch(() => jsonResponse({ search_results: [{ id: "hrs_1" }] }));
    const tools = createMcpTools(
      new OrchidClient({
        fetch,
        maxRetries: 0,
        refreshCredentials: async (): Promise<Credentials> => {
          refreshes += 1;
          await delay(5);
          return { username: "user", password: "pass" };
        },
      })
    );
    const search = tools.find((tool) => tool.name === "search_horses");
    if (!search) {
      throw new Error("search_horses tool missing");
    }
    const results = await Promise.all(Array.from({ length: 8 }, () => search.handler({ name: "Frankel" })));
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(8);
  });
});

describe("chaos: stateful mock HTTP server", () => {
  test("per-path 429 jitter drains into an evolving stateful payload", async () => {
    const hits = new Map<string, number>();
    const state = { total: 0 };
    const { fetch, calls } = scriptedFetch((call) => {
      const key = call.url.pathname;
      const count = (hits.get(key) ?? 0) + 1;
      hits.set(key, count);
      if (count <= 2) {
        return jsonResponse({ detail: "rate limited" }, 429, { "Retry-After": "0.05" });
      }
      state.total += 1;
      return jsonResponse({ courses: [], total: state.total });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const first = await client.listCourses();
    expect(first.total).toBe(1);
    expect(calls).toHaveLength(3);
    const second = await client.listCourses();
    expect(second.total).toBe(2);
    expect(calls).toHaveLength(4);
    expect(hits.get("/v1/courses")).toBe(4);
  });

  test("MCP tool handlers report exhausted chaos as an error result instead of throwing", async () => {
    const { fetch } = scriptedFetch(() => jsonResponse({ detail: "server error" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("list_regions", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });
});
