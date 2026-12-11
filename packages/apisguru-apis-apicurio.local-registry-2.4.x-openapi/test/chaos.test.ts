import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { TokenCache } from "../src/security";
import { createMcpServer } from "../src/mcp";

interface Served {
  status: number;
  body: string;
  headers: Record<string, string>;
}

interface RouteState {
  hits: number;
  readonly script: Served[];
}

const ok = (body: unknown, headers: Record<string, string> = {}): Served => ({
  status: 200,
  body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...headers },
});

const status = (code: number, headers: Record<string, string> = {}): Served => ({
  status: code,
  body: JSON.stringify({ error_code: code, message: `chaos ${code}` }),
  headers: { "Content-Type": "application/json", ...headers },
});

const ROUTES: Record<string, RouteState> = {
  "/chaos/always429": { hits: 0, script: [status(429)] },
  "/chaos/hostile429": { hits: 0, script: [status(429, { "Retry-After": "3600" })] },
  "/chaos/retry429": { hits: 0, script: [status(429, { "Retry-After": "1" }), ok({ recovered: true })] },
  "/chaos/flaky502": { hits: 0, script: [status(502), status(502), ok({ recovered: "502" })] },
  "/chaos/flaky503": { hits: 0, script: [status(503), status(503), ok({ recovered: "503" })] },
  "/chaos/flaky504": { hits: 0, script: [status(504), status(504), ok({ recovered: "504" })] },
  "/chaos/dead502": { hits: 0, script: [status(502)] },
  "/chaos/hang": { hits: 0, script: [ok({ slow: true })] },
  "/chaos/malformed": {
    hits: 0,
    script: [{ status: 200, body: '{"broken": ', headers: { "Content-Type": "application/json" } }],
  },
  "/chaos/empty204": { hits: 0, script: [{ status: 204, body: "", headers: {} }] },
  "/chaos/plaintext": {
    hits: 0,
    script: [{ status: 200, body: "hello registry", headers: { "Content-Type": "text/plain" } }],
  },
  "/chaos/polluted": { hits: 0, script: [ok(JSON.parse('{"__proto__":{"compromised":true},"ok":true}'))] },
  "/chaos/teapot": { hits: 0, script: [status(418)] },
  "/chaos/ratelimited-then-500": { hits: 0, script: [status(429), status(500)] },
  "/system/info": { hits: 0, script: [status(418), ok({ name: "Apicurio Registry" })] },
};

let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";
let slowRequests = 0;

function nextServed(state: RouteState): Served {
  const index = Math.min(state.hits, state.script.length - 1);
  state.hits += 1;
  return state.script[index] ?? ok({});
}

beforeAll(() => {
  const started = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const state = ROUTES[path];
      if (!state) {
        return new Response(JSON.stringify({ message: "unknown chaos route" }), { status: 404 });
      }
      const served = nextServed(state);
      if (path === "/chaos/hang") {
        slowRequests += 1;
        await Bun.sleep(400);
      }
      return new Response(served.status === 204 ? null : served.body, {
        status: served.status,
        headers: served.headers,
      });
    },
  });
  server = started;
  baseUrl = `http://127.0.0.1:${started.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function resetRoutes(): void {
  for (const state of Object.values(ROUTES)) {
    state.hits = 0;
  }
}

function chaosClient(options: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    timeoutMs: options.timeoutMs ?? 2_000,
    maxRetries: options.maxRetries ?? 0,
    baseDelayMs: options.baseDelayMs ?? 1,
  });
}

function routePath(name: string): string {
  return `/chaos/${name}`;
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("a 429 surfaces as ApiError once retries are exhausted", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 2, baseDelayMs: 1 });
    await expect(client.dispatch({ method: "GET", path: routePath("always429") })).rejects.toThrow(ApiError);
    expect(ROUTES["/chaos/always429"]?.hits).toBe(3);
  });

  test("a 429 honours Retry-After and succeeds on the retry", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.dispatch<{ recovered?: boolean }>({ method: "GET", path: routePath("retry429") });
    expect(result.recovered).toBe(true);
    expect(ROUTES["/chaos/retry429"]?.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("a hostile Retry-After is capped so it cannot stall the client", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.dispatch({ method: "GET", path: routePath("hostile429") })).rejects.toThrow(ApiError);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("the ApiError carries the status and the registry error body", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 0 });
    try {
      await client.dispatch({ method: "GET", path: routePath("always429") });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(429);
      expect((apiError.body as { error_code?: number }).error_code).toBe(429);
    }
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const [route, code] of [
    ["flaky502", "502"],
    ["flaky503", "503"],
    ["flaky504", "504"],
  ] as const) {
    test(`${code} outages are retried until the registry recovers`, async () => {
      resetRoutes();
      const client = chaosClient({ maxRetries: 2, baseDelayMs: 1 });
      const result = await client.dispatch<{ recovered?: string }>({ method: "GET", path: routePath(route) });
      expect(result.recovered).toBe(code);
      expect(ROUTES[`/chaos/${route}`]?.hits).toBe(3);
    });
  }

  test("a persistent outage stops after maxRetries attempts", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 2, baseDelayMs: 1 });
    await expect(client.dispatch({ method: "GET", path: routePath("dead502") })).rejects.toThrow(ApiError);
    expect(ROUTES["/chaos/dead502"]?.hits).toBe(3);
  });

  test("non-retryable statuses fail on the first attempt", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 3, baseDelayMs: 1 });
    await expect(client.dispatch({ method: "GET", path: routePath("teapot") })).rejects.toThrow(ApiError);
    expect(ROUTES["/chaos/teapot"]?.hits).toBe(1);
  });

  test("a retryable status followed by a hard failure surfaces the hard failure", async () => {
    resetRoutes();
    const client = chaosClient({ maxRetries: 2, baseDelayMs: 1 });
    await expect(client.dispatch({ method: "GET", path: routePath("ratelimited-then-500") })).rejects.toThrow(
      ApiError
    );
    expect(ROUTES["/chaos/ratelimited-then-500"]?.hits).toBe(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging registry call is aborted by the per-attempt timeout", async () => {
    resetRoutes();
    const client = chaosClient({ timeoutMs: 40, maxRetries: 0 });
    const started = Date.now();
    await expect(client.dispatch({ method: "GET", path: routePath("hang") })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("timeouts are not retried when maxRetries is zero", async () => {
    resetRoutes();
    const before = slowRequests;
    const client = chaosClient({ timeoutMs: 40, maxRetries: 0 });
    await expect(client.dispatch({ method: "GET", path: routePath("hang") })).rejects.toThrow();
    expect(slowRequests - before).toBe(1);
  });

  test("a caller supplied signal aborts the request", async () => {
    resetRoutes();
    const controller = new AbortController();
    const client = chaosClient({ timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.dispatch({ method: "GET", path: routePath("hang"), signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
  });

  test("a request that resolves before the timeout is not aborted", async () => {
    resetRoutes();
    const client = chaosClient({ timeoutMs: 5_000, maxRetries: 0 });
    const result = await client.dispatch<string>({ method: "GET", path: routePath("plaintext") });
    expect(result).toBe("hello registry");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON is returned verbatim as text instead of throwing", async () => {
    resetRoutes();
    const client = chaosClient();
    const result = await client.dispatch<string>({ method: "GET", path: routePath("malformed") });
    expect(result).toBe('{"broken": ');
  });

  test("an empty 204 body resolves with no value", async () => {
    resetRoutes();
    const client = chaosClient();
    await expect(client.dispatch({ method: "DELETE", path: routePath("empty204") })).resolves.toBeUndefined();
  });

  test("a plain-text body is passed through unchanged", async () => {
    resetRoutes();
    const client = chaosClient();
    await expect(client.dispatch<string>({ method: "GET", path: routePath("plaintext") })).resolves.toBe(
      "hello registry"
    );
  });

  test("polluted response keys are stripped before the body reaches callers", async () => {
    resetRoutes();
    const client = chaosClient();
    const body = await client.dispatch<Record<string, unknown>>({ method: "GET", path: routePath("polluted") });
    expect(body.ok).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(body, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).compromised).toBeUndefined();
  });

  test("the MCP layer reports registry errors as text results with the status prefix", async () => {
    resetRoutes();
    const toolServer = createMcpServer(chaosClient({ maxRetries: 0 }));
    const result = await toolServer.callTool("get_system_info", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("418:")).toBe(true);
  });
});

describe("chaos: single-flight OAuth refresh races", () => {
  test("a burst of concurrent callers triggers exactly one refresh", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await Bun.sleep(5);
      return `token-${refreshes}`;
    }, 60_000);
    const tokens = await Promise.all(Array.from({ length: 100 }, () => cache.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(cache.refreshCount).toBe(1);
  });

  test("a failed in-flight refresh is shared, then the next caller retries", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await Bun.sleep(5);
      if (refreshes === 1) {
        throw new Error("oauth 503");
      }
      return "token-ok";
    }, 60_000);
    const settled = await Promise.allSettled(Array.from({ length: 8 }, () => cache.get()));
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
    expect(await cache.get()).toBe("token-ok");
    expect(refreshes).toBe(2);
  });

  test("an expired token is refreshed once even under concurrency", async () => {
    let now = 0;
    let refreshes = 0;
    const cache = new TokenCache(
      async () => {
        refreshes += 1;
        await Bun.sleep(2);
        return `token-${refreshes}`;
      },
      10,
      () => now
    );
    expect(await cache.get()).toBe("token-1");
    now = 11;
    const tokens = await Promise.all(Array.from({ length: 20 }, () => cache.get()));
    expect(refreshes).toBe(2);
    expect(new Set(tokens)).toEqual(new Set(["token-2"]));
  });

  test("invalidate during an in-flight refresh does not lose the fresh token", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await Bun.sleep(5);
      return `token-${refreshes}`;
    }, 60_000);
    const pending = cache.get();
    cache.invalidate();
    expect(await pending).toBe("token-1");
    expect(await cache.get()).toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("a refresh returning CRLF is rejected and never cached", async () => {
    const cache = new TokenCache(async () => "bad\r\nX-Injected: 1", 60_000);
    await expect(cache.get()).rejects.toThrow();
    await expect(cache.get()).rejects.toThrow();
  });
});

describe("chaos: SDK dispatch under a stateful mock", () => {
  test("a custom fetch that flips behaviour per request drives retry logic", async () => {
    let hits = 0;
    const fetch: FetchLike = async () => {
      hits += 1;
      if (hits === 1) {
        return new Response(JSON.stringify({ error_code: 503 }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ name: "Apicurio Registry" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new OrchidClient({
      baseUrl: "https://registry.example.com/apis/registry/v2",
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const info = await client.getSystemInfo();
    expect(info.name).toBe("Apicurio Registry");
    expect(hits).toBe(2);
  });

  test("a network error is retried and reported without leaking credentials", async () => {
    let hits = 0;
    const secret = "chaos-bearer-secret";
    const fetch: FetchLike = async () => {
      hits += 1;
      throw new Error(`socket closed for Bearer ${secret}`);
    };
    const client = new OrchidClient({
      baseUrl: "https://registry.example.com/apis/registry/v2",
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      headers: { Authorization: `Bearer ${secret}` },
    });
    let message = "";
    try {
      await client.getSystemInfo();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(hits).toBe(2);
    expect(message.includes(secret)).toBe(false);
  });
});
