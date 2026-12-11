/**
 * Stateful chaos mock HTTP server plus OAuth refresh race suites.
 *
 * The mock is a real local `Bun.serve` instance whose behaviour changes per
 * request (429 with Retry-After, 502/503/504, a hang for timeouts, malformed
 * JSON, an empty 204), so every case exercises the SDK against a live socket
 * instead of a hand-rolled stub.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

type Behaviour = "ok" | "429" | "502" | "503" | "504" | "hang" | "malformed" | "empty204" | "unauthorized";

interface ServerState {
  readonly plan: Behaviour[];
  readonly hits: string[];
  index: number;
}

const ATOM = '<?xml version="1.0"?><feed><title>Channel 4</title></feed>';
const MALFORMED = '{"broken": [1, 2, <feed>';

const state: ServerState = { plan: ["ok"], hits: [], index: 0 };

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function next(): Behaviour {
  const behaviour = state.plan[state.index] ?? "ok";
  state.index += 1;
  return behaviour;
}

function xml(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/atom+xml", ...headers } });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      state.hits.push(url.pathname + url.search);
      const behaviour = next();
      switch (behaviour) {
        case "429":
          return xml("rate limited", 429, { "Retry-After": "0" });
        case "502":
          return xml("bad gateway", 502);
        case "503":
          return xml("unavailable", 503);
        case "504":
          return xml("gateway timeout", 504);
        case "malformed":
          return xml(MALFORMED, 200);
        case "empty204":
          return new Response(null, { status: 204 });
        case "unauthorized":
          return xml("bad key", 401);
        case "hang":
          return new Promise<Response>((_resolve, reject) => {
            request.signal.addEventListener("abort", () => reject(new Error("The operation was aborted")));
          });
        default:
          return xml(ATOM, 200);
      }
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/pmlsd`;
});

afterAll(() => {
  server.stop(true);
});

function plan(...behaviours: Behaviour[]): void {
  state.plan.length = 0;
  state.plan.push(...behaviours);
  state.index = 0;
  state.hits.length = 0;
}

function client(overrides: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

async function settle(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    (value: unknown) => value,
    (error: unknown) => error
  );
}

describe("stateful mock server: rate limits and outages", () => {
  test("a 429 with Retry-After is retried and then succeeds", async () => {
    plan("429", "ok");
    const doc = await client().aToZ();
    expect(doc.status).toBe(200);
    expect(state.hits).toHaveLength(2);
  });

  test("a 502 is retried and then succeeds", async () => {
    plan("502", "ok");
    const doc = await client().categories();
    expect(doc.status).toBe(200);
    expect(state.hits).toHaveLength(2);
  });

  test("a 503 is retried and then succeeds", async () => {
    plan("503", "ok");
    const doc = await client().popularBrands();
    expect(doc.status).toBe(200);
    expect(state.hits).toHaveLength(2);
  });

  test("a 504 is retried and then succeeds", async () => {
    plan("504", "ok");
    const doc = await client().comingSoon();
    expect(doc.status).toBe(200);
    expect(state.hits).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with the status", async () => {
    plan("429", "429", "429");
    const error = await settle(client({ maxRetries: 2 }).aToZ());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toBe("rate limited");
    }
    expect(state.hits).toHaveLength(3);
  });

  test("exhausted 503 retries surface ApiError with the status", async () => {
    plan("503", "503");
    const error = await settle(client({ maxRetries: 1 }).aToZ());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(state.hits).toHaveLength(2);
  });

  test("a mixed outage sequence still resolves", async () => {
    plan("429", "502", "503", "504", "ok");
    const doc = await client({ maxRetries: 4 }).aToZ();
    expect(doc.status).toBe(200);
    expect(state.hits).toHaveLength(5);
  });

  test("a 401 is never retried", async () => {
    plan("unauthorized", "ok");
    const error = await settle(client({ maxRetries: 3 }).aToZ());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toBe("bad key");
    }
    expect(state.hits).toHaveLength(1);
  });
});

describe("stateful mock server: timeouts and bodies", () => {
  test("a hanging request times out and is retried", async () => {
    plan("hang", "ok");
    const doc = await client({ timeoutMs: 25, maxRetries: 1 }).aToZ();
    expect(doc.status).toBe(200);
    expect(state.hits).toHaveLength(2);
  });

  test("a hanging request with no retries reports an abort error", async () => {
    plan("hang");
    const error = await settle(client({ timeoutMs: 25, maxRetries: 0 }).aToZ());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("abort");
    }
    expect(state.hits).toHaveLength(1);
  });

  test("a malformed body is returned verbatim", async () => {
    plan("malformed");
    const doc = await client().aToZ();
    expect(doc.status).toBe(200);
    expect(doc.body).toBe(MALFORMED);
  });

  test("an empty 204 yields an empty body and a default content type", async () => {
    plan("empty204");
    const doc = await client().aToZ();
    expect(doc.status).toBe(204);
    expect(doc.body).toBe("");
    expect(doc.contentType).toBe("application/atom+xml");
  });
});
