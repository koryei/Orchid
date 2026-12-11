import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, IntuneClient, type ClientOptions } from "../src/client";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

type Handler = (req: Request, url: URL) => Response | Promise<Response>;

interface ServerState {
  handler: Handler;
  requests: Recorded[];
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const payload = { value: [{ id: "1", name: "first" }] };

function ok(): Response {
  return json(payload);
}

const state: ServerState = { handler: () => ok(), requests: [] };

const server = Bun.serve({
  port: 0,
  fetch: async (req, srv) => {
    const url = new URL(req.url);
    state.requests.push({
      method: req.method,
      url: url.toString(),
      headers: new Headers(req.headers),
      body: req.body ? await req.text() : null,
    });
    return state.handler(req, url);
  },
});

const BASE = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  void server.stop(true);
});

beforeEach(() => {
  state.requests.length = 0;
  state.handler = () => ok();
});

function makeClient(options: ClientOptions = {}): IntuneClient {
  return new IntuneClient({
    baseUrl: BASE,
    baseDelayMs: 1,
    maxRetryAfterMs: 50,
    ...options,
  });
}

/** Serve the scripted responses in order, repeating the last one. */
function script(responses: (() => Response)[]): Handler {
  let index = 0;
  return () => {
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return next ? next() : ok();
  };
}

/** A response that only arrives after `ms`, so the client can time out first. */
function hang(ms: number): Promise<Response> {
  return new Promise<Response>((resolve) => {
    setTimeout(() => resolve(ok()), ms);
  });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    state.handler = script([() => json({ message: "slow down" }, 429, { "Retry-After": "1" }), () => ok()]);
    const result = await makeClient().getLocations();
    expect(result.value).toHaveLength(1);
    expect(state.requests).toHaveLength(2);
  });

  test("Retry-After drives the delay and is capped by maxRetryAfterMs", async () => {
    state.handler = script([() => json({ message: "slow down" }, 429, { "Retry-After": "30" }), () => ok()]);
    const started = Date.now();
    await makeClient({ maxRetryAfterMs: 25 }).getLocations();
    expect(Date.now() - started).toBeGreaterThanOrEqual(20);
    expect(state.requests).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with the parsed body", async () => {
    state.handler = () => json({ code: "TooManyRequests", message: "quota" }, 429, { "Retry-After": "0" });
    const error = await capture(makeClient({ maxRetries: 2 }).getLocations());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "quota" });
    }
    expect(state.requests).toHaveLength(3);
  });

  test("malformed Retry-After falls back to linear backoff", async () => {
    state.handler = script([
      () => json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      () => ok(),
    ]);
    await makeClient({ baseDelayMs: 2 }).getLocations();
    expect(state.requests).toHaveLength(2);
  });

  test("stateful 429 -> 503 -> 502 -> 200 sequence is fully retried", async () => {
    state.handler = script([
      () => json({ message: "rate" }, 429, { "Retry-After": "0" }),
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "bad gateway" }, 502),
      () => ok(),
    ]);
    const result = await makeClient({ maxRetries: 4 }).getApps("tenant.local");
    expect(result.value[0]?.name).toBe("first");
    expect(state.requests).toHaveLength(4);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and then succeeds", async () => {
    state.handler = script([() => json({ message: "bad gateway" }, 502), () => ok()]);
    const result = await makeClient().getStatuses("tenant");
    expect(result.properties).toBeUndefined();
    expect(state.requests).toHaveLength(2);
  });

  test("503 is retried and then succeeds", async () => {
    state.handler = script([() => json({ message: "unavailable" }, 503), () => ok()]);
    await makeClient().getUserDevices("tenant", "user");
    expect(state.requests).toHaveLength(2);
  });

  test("504 is retried and then succeeds", async () => {
    state.handler = script([() => json({ message: "gateway timeout" }, 504), () => ok()]);
    await makeClient().iosGetPolicies("tenant");
    expect(state.requests).toHaveLength(2);
  });

  test("500 is not retried", async () => {
    state.handler = () => json({ code: "Internal", message: "boom" }, 500);
    const error = await capture(makeClient({ maxRetries: 3 }).getLocations());
    expect(error instanceof ApiError).toBe(true);
    expect(state.requests).toHaveLength(1);
  });

  test("network failure is retried and then succeeds", async () => {
    let calls = 0;
    const client = makeClient({
      fetch: async (input, init) => {
        calls += 1;
        if (calls === 1) {
          throw new TypeError("connection reset");
        }
        return fetch(input, init);
      },
    });
    await client.getLocations();
    expect(calls).toBe(2);
  });

  test("non-Error rejection is wrapped into a retryable failure", async () => {
    let calls = 0;
    const client = makeClient({
      maxRetries: 1,
      fetch: async (input, init) => {
        calls += 1;
        if (calls === 1) {
          throw "socket closed";
        }
        return fetch(input, init);
      },
    });
    await client.getLocations();
    expect(calls).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    state.handler = () => hang(400);
    const error = await capture(makeClient({ timeoutMs: 20, maxRetries: 0 }).getLocations());
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Timeout of 20ms exceeded");
  });

  test("a timeout is retryable and the retry can succeed", async () => {
    let calls = 0;
    state.handler = () => {
      calls += 1;
      return calls === 1 ? hang(400) : ok();
    };
    const result = await makeClient({ timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 }).getLocations();
    expect(result.value).toHaveLength(1);
    expect(calls).toBe(2);
  });

  test("caller abort during a hang rejects without further retries", async () => {
    state.handler = () => hang(400);
    const controller = new AbortController();
    const pending = makeClient({ timeoutMs: 5_000, maxRetries: 3 }).getLocations({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await capture(pending);
    expect((error as Error).message).toContain("aborted");
    expect(state.requests).toHaveLength(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await capture(makeClient().getLocations({}, { signal: controller.signal }));
    expect((error as Error).message).toContain("aborted");
    expect(state.requests).toHaveLength(0);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a 200 is a hard error", async () => {
    state.handler = () => new Response("{not-json", { status: 200 });
    const error = await capture(makeClient({ maxRetries: 0 }).getLocations());
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).message).toContain("Malformed JSON response");
  });

  test("malformed JSON on an error keeps the raw text as the body", async () => {
    state.handler = () => new Response("<html>gateway</html>", { status: 401 });
    const error = await capture(makeClient({ maxRetries: 0 }).getLocations());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("empty 204 resolves with undefined", async () => {
    state.handler = () => new Response(null, { status: 204 });
    await expect(makeClient().iosDeletePolicy("tenant", "policy")).resolves.toBeUndefined();
  });

  test("empty 200 body resolves with undefined", async () => {
    state.handler = () => new Response("", { status: 200 });
    await expect(makeClient().androidDeleteApp("tenant", "policy", "app")).resolves.toBeUndefined();
  });

  test("304 body is treated as empty", async () => {
    state.handler = () => new Response(null, { status: 304 });
    const error = await capture(makeClient({ maxRetries: 0 }).getLocations());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(304);
      expect(error.body).toBeUndefined();
    }
  });
});
