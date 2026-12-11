import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

type Behaviour =
  | "ok"
  | "rate-limit"
  | "flaky-502"
  | "down-503"
  | "gateway-504"
  | "hang"
  | "malformed"
  | "empty-204"
  | "empty-200"
  | "server-error"
  | "text-error";

interface Recorded {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  body: string | null;
}

interface MockState {
  plan: Behaviour[];
  hits: number;
  retryAfter: string | null;
  hangMs: number;
  requests: Recorded[];
}

interface Mock {
  baseUrl: string;
  state: MockState;
  reset(plan: Behaviour[], retryAfter?: string | null): void;
  stop(): void;
}

function createMock(): Mock {
  const state: MockState = { plan: [], hits: 0, retryAfter: "0", hangMs: 400, requests: [] };
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      state.requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("Authorization"),
        body: body.length > 0 ? body : null,
      });
      state.hits += 1;
      const behaviour = state.plan.shift() ?? "ok";
      switch (behaviour) {
        case "rate-limit":
          return new Response(JSON.stringify({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } }), {
            status: 429,
            headers: state.retryAfter === null ? {} : { "Retry-After": state.retryAfter },
          });
        case "flaky-502":
          return new Response('{"error": ', { status: 502 });
        case "down-503":
          return new Response(JSON.stringify({ error: { code: 503 } }), { status: 503 });
        case "gateway-504":
          return new Response("", { status: 504 });
        case "hang":
          return new Promise<Response>((resolve) => {
            setTimeout(() => resolve(new Response("{}", { status: 200 })), state.hangMs);
          });
        case "malformed":
          return new Response('{"truncated": ', { status: 200 });
        case "empty-204":
          return new Response(null, { status: 204 });
        case "empty-200":
          return new Response("", { status: 200 });
        case "server-error":
          return new Response(JSON.stringify({ error: { code: 500, message: "boom" } }), { status: 500 });
        case "text-error":
          return new Response("upstream exploded", { status: 500 });
        default:
          return new Response(JSON.stringify({ scriptId: "s", title: "ok", hits: state.hits }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
      }
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    state,
    reset(plan, retryAfter = "0") {
      state.plan = [...plan];
      state.hits = 0;
      state.requests = [];
      state.retryAfter = retryAfter;
    },
    stop() {
      server.stop(true);
    },
  };
}

const mock = createMock();

afterAll(() => {
  mock.stop();
});

beforeEach(() => {
  mock.reset([]);
});

function client(options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number; accessToken?: string } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    baseDelayMs: 2,
    maxRetries: 2,
    ...options,
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and the request eventually succeeds", async () => {
    mock.reset(["rate-limit"]);
    const result = await client().getProject({ scriptId: "s" });
    expect(result.scriptId).toBe("s");
    expect(mock.state.hits).toBe(2);
  });

  test("429 honours a one second Retry-After header", async () => {
    mock.reset(["rate-limit"], "1");
    const started = Date.now();
    await client().getProject({ scriptId: "s" });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(mock.state.hits).toBe(2);
  });

  test("429 with an unparsable Retry-After falls back to the base delay", async () => {
    mock.reset(["rate-limit"], "not-a-number");
    await client().getProject({ scriptId: "s" });
    expect(mock.state.hits).toBe(2);
  });

  test("exhausted 429 retries surface an ApiError with the parsed body", async () => {
    mock.reset(["rate-limit", "rate-limit", "rate-limit"]);
    const error = await client({ maxRetries: 1 }).getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    }
    expect(mock.state.hits).toBe(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 with a truncated body is retried and then succeeds", async () => {
    mock.reset(["flaky-502"]);
    const result = await client().getProject({ scriptId: "s" });
    expect(result.title).toBe("ok");
    expect(mock.state.hits).toBe(2);
  });

  test("503 twice is retried up to maxRetries and then succeeds", async () => {
    mock.reset(["down-503", "down-503"]);
    const result = await client().getProject({ scriptId: "s" });
    expect(result.scriptId).toBe("s");
    expect(mock.state.hits).toBe(3);
  });

  test("504 with an empty body is retried and then reported when exhausted", async () => {
    mock.reset(["gateway-504", "gateway-504", "gateway-504"]);
    const error = await client({ maxRetries: 1 }).getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBeUndefined();
    }
    expect(mock.state.hits).toBe(2);
  });

  test("a mixed 429, 503 and 200 sequence is replayed against the same URL", async () => {
    mock.reset(["rate-limit", "down-503"]);
    await client().getProject({ scriptId: "abc" });
    expect(mock.state.hits).toBe(3);
    expect(new Set(mock.state.requests.map((entry) => `${entry.method} ${entry.path}`))).toEqual(
      new Set(["GET /v1/projects/abc"])
    );
  });

  test("a POST body is replayed byte for byte on every retry", async () => {
    mock.reset(["down-503"]);
    await client().createProject({ body: { title: "demo", parentId: "p1" } });
    expect(mock.state.requests).toHaveLength(2);
    expect(mock.state.requests[0]?.body).toBe(mock.state.requests[1]?.body ?? "");
    expect(JSON.parse(mock.state.requests[1]?.body ?? "{}")).toEqual({ title: "demo", parentId: "p1" });
  });

  test("500 is not retried and keeps a JSON body on the ApiError", async () => {
    mock.reset(["server-error"]);
    const error = await client({ maxRetries: 3 }).getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ error: { code: 500, message: "boom" } });
    }
    expect(mock.state.hits).toBe(1);
  });

  test("a non JSON error body is preserved as text", async () => {
    mock.reset(["text-error"]);
    const error = await client().getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("upstream exploded");
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-request timeout", async () => {
    mock.reset(["hang"]);
    const error = await client({ timeoutMs: 60, maxRetries: 3 }).getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("Request aborted");
    expect(mock.state.hits).toBe(1);
  });

  test("a caller abort during a hanging request rejects immediately", async () => {
    mock.reset(["hang"]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const error = await client({ timeoutMs: 5_000 })
      .getProject({ scriptId: "s" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect((error as Error).message).toBe("Request aborted");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is an ApiError carrying the raw text", async () => {
    mock.reset(["malformed"]);
    const error = await client().getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
      expect(error.body).toBe('{"truncated": ');
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    mock.reset(["empty-204"]);
    const result = await client().deleteDeployment({ scriptId: "s", deploymentId: "d1" });
    expect(result).toBeUndefined();
    expect(mock.state.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    mock.reset(["empty-200"]);
    const result = await client().getContent({ scriptId: "s" });
    expect(result).toBeUndefined();
  });
});
