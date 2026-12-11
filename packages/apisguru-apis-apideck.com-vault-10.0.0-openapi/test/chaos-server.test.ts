import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { failure } from "./chaos-helpers";

/**
 * Stateful chaos server: one real HTTP endpoint whose answer depends on how
 * many times each path has already been requested, so retry, backoff and
 * timeout behaviour is exercised over an actual socket.
 */
interface Hit {
  readonly path: string;
  readonly method: string;
  readonly retryAfter: string | null;
}

const hits: Hit[] = [];
const counters = new Map<string, number>();

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function respond(path: string): Response {
  if (path === "/vault/connections") {
    const n = bump(path);
    return n <= 2
      ? new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        })
      : jsonResponse({ status_code: 200, data: [{ id: "crm+pipedrive" }] });
  }
  if (path === "/vault/consumers") {
    const n = bump(path);
    if (n === 1) return jsonResponse({ message: "bad gateway" }, 502);
    if (n === 2) return jsonResponse({ message: "unavailable" }, 503);
    return jsonResponse({ data: [{ consumer_id: "c1" }] });
  }
  if (path === "/vault/sessions") {
    return new Response("{half-written", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (path === "/vault/callback") {
    return jsonResponse({ data: { state: "s-1", code: "c-1" } });
  }
  if (path.startsWith("/vault/consumers/")) {
    return new Response(null, { status: 204 });
  }
  if (path.startsWith("/vault/connections/")) {
    return jsonResponse({ message: "still down" }, 504);
  }
  if (path === "/vault/logs") {
    return jsonResponse({ data: [] });
  }
  return jsonResponse({ message: "not found" }, 404);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let server: ReturnType<typeof Bun.serve> | null = null;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      hits.push({
        path: url.pathname,
        method: request.method,
        retryAfter: request.headers.get("x-retry-after"),
      });
      if (url.pathname === "/vault/revoke/hang/app-1") {
        return new Promise<Response>(() => {
          // Never settles: the client must abort this request itself.
        });
      }
      return respond(url.pathname);
    },
  });
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

function baseUrl(): string {
  if (!server) throw new Error("chaos server not started");
  return server.url.origin;
}

describe("chaos: stateful HTTP mock over a real socket", () => {
  test("429 responses are retried with Retry-After until the server heals", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), baseDelayMs: 1, maxRetries: 3 });
    const result = await client.connectionsAll();
    expect(result).toEqual({ status_code: 200, data: [{ id: "crm+pipedrive" }] });
    expect(counters.get("/vault/connections")).toBe(3);
  });

  test("502 then 503 then 200 is retried to success", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), baseDelayMs: 1, maxRetries: 3 });
    const result = await client.consumersAll();
    expect(result).toEqual({ data: [{ consumer_id: "c1" }] });
    expect(counters.get("/vault/consumers")).toBe(3);
  });

  test("malformed JSON from the live server is an ApiError", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), maxRetries: 0 });
    const error = await failure(() => client.sessionsCreate({ body: {} }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("an empty 204 delete resolves to undefined", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl() });
    await expect(client.consumersDelete({ consumerId: "c1" })).resolves.toBeUndefined();
  });

  test("504 outages exhaust retries and raise ApiError", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), baseDelayMs: 1, maxRetries: 1 });
    const error = await failure(() =>
      client.connectionsOne({ unifiedApi: "crm", serviceId: "pipedrive" })
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "still down" });
    }
  });

  test("a hanging request is cut off by the AbortController timeout", async () => {
    const client = new OrchidClient({ baseUrl: baseUrl(), timeoutMs: 30, maxRetries: 0 });
    const started = Date.now();
    const error = await failure(() =>
      client.connectionsRevoke({
        serviceId: "hang",
        applicationId: "app-1",
        state: "s-1",
        redirectUri: "https://example.com/cb",
      })
    );
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("every request carried the expected method and path", () => {
    const methods = new Set(hits.map((hit) => `${hit.method} ${hit.path}`));
    expect(methods.has("GET /vault/connections")).toBe(true);
    expect(methods.has("GET /vault/consumers")).toBe(true);
    expect(methods.has("POST /vault/sessions")).toBe(true);
    expect(methods.has("DELETE /vault/consumers/c1")).toBe(true);
    expect(methods.has("GET /vault/connections/crm/pipedrive")).toBe(true);
  });
});
