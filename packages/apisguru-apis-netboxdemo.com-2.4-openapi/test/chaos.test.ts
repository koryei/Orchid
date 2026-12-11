import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TimeoutError, createClient } from "../src/client";

type Handler = (req: Request, attempt: number) => Response | Promise<Response>;

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const routes = new Map<string, Handler>();
const hits = new Map<string, number>();

function route(path: string, handler: Handler): void {
  routes.set(path, handler);
  hits.set(path, 0);
}

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

const hang = (req: Request): Promise<Response> =>
  new Promise<Response>((resolve) => {
    const timer = setTimeout(() => resolve(new Response("late", { status: 200 })), 1_000);
    req.signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve(new Response("aborted", { status: 499 }));
      },
      { once: true }
    );
  });

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(req) {
      const key = new URL(req.url).pathname;
      const attempt = (hits.get(key) ?? 0) + 1;
      hits.set(key, attempt);
      const handler = routes.get(key);
      if (!handler) {
        return new Response("no route", { status: 404 });
      }
      return handler(req, attempt);
    },
  });
  baseUrl = server.url.origin;
});

afterAll(() => {
  server.stop(true);
});

describe("stateful chaos mock: rate limits and outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    route("/chaos/429-once", (_req, attempt) =>
      attempt === 1 ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } }) : json({ ok: true })
    );
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1 });
    await expect(client.request("GET", "/chaos/429-once")).resolves.toEqual({ ok: true });
    expect(hits.get("/chaos/429-once")).toBe(2);
  });

  test("Retry-After is honoured but capped by maxDelayMs", async () => {
    route("/chaos/429-cap", (_req, attempt) =>
      attempt === 1 ? new Response("wait", { status: 429, headers: { "Retry-After": "5" } }) : json({ ok: 1 })
    );
    const client = new OrchidClient({ baseUrl, maxDelayMs: 10 });
    const started = Date.now();
    await expect(client.request("GET", "/chaos/429-cap")).resolves.toEqual({ ok: 1 });
    expect(Date.now() - started).toBeLessThan(500);
    expect(hits.get("/chaos/429-cap")).toBe(2);
  });

  test("429 exhausted after maxRetries throws ApiError 429", async () => {
    route("/chaos/429-always", () => new Response("limit", { status: 429, headers: { "Retry-After": "0" } }));
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.request("GET", "/chaos/429-always").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(hits.get("/chaos/429-always")).toBe(3);
  });

  test("502, 503 and 504 are retried until success", async () => {
    route("/chaos/outage", (_req, attempt) => {
      if (attempt === 1) return new Response("bad gateway", { status: 502 });
      if (attempt === 2) return new Response("unavailable", { status: 503 });
      if (attempt === 3) return new Response("timeout", { status: 504 });
      return json({ recovered: true });
    });
    const client = new OrchidClient({ baseUrl, maxRetries: 4, baseDelayMs: 1 });
    await expect(client.request("GET", "/chaos/outage")).resolves.toEqual({ recovered: true });
    expect(hits.get("/chaos/outage")).toBe(4);
  });

  test("503 exhausted throws ApiError 503", async () => {
    route("/chaos/503", () => new Response("down", { status: 503 }));
    const client = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.request("GET", "/chaos/503").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(hits.get("/chaos/503")).toBe(2);
  });

  test("504 is not retried when maxRetries is zero", async () => {
    route("/chaos/504", () => new Response("timeout", { status: 504 }));
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.request("GET", "/chaos/504").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(hits.get("/chaos/504")).toBe(1);
  });

  test("a hanging response aborts with TimeoutError", async () => {
    route("/chaos/hang", (req) => hang(req));
    const client = new OrchidClient({ baseUrl, timeoutMs: 20, maxRetries: 0 });
    const error = await client.request("GET", "/chaos/hang").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TimeoutError);
    expect((error as TimeoutError).timeoutMs).toBe(20);
  });

  test("a caller AbortSignal cancels the request", async () => {
    route("/chaos/hang-signal", (req) => hang(req));
    const client = new OrchidClient({ baseUrl, timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.request("GET", "/chaos/hang-signal", {}, { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((e: unknown) => e);
    expect((error as Error).name).toBe("AbortError");
  });

  test("an already aborted signal short-circuits the request", async () => {
    route("/chaos/never", () => json({ ok: true }));
    const client = new OrchidClient({ baseUrl });
    const controller = new AbortController();
    controller.abort();
    const error = await client.request("GET", "/chaos/never", {}, { signal: controller.signal }).catch((e: unknown) => e);
    expect((error as Error).name).toBe("AbortError");
    expect(hits.get("/chaos/never")).toBe(0);
  });
});

describe("stateful chaos mock: payload edge cases", () => {
  test("malformed JSON on a 200 surfaces ApiError", async () => {
    route("/chaos/bad-json", () => new Response("{not json", { status: 200 }));
    const client = new OrchidClient({ baseUrl });
    const error = await client.request("GET", "/chaos/bad-json").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
    expect((error as ApiError).body).toBe("{not json");
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    route("/chaos/bad-json-500", () => new Response("<html>boom</html>", { status: 500 }));
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.request("GET", "/chaos/bad-json-500").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).body).toBe("<html>boom</html>");
  });

  test("empty 204 responses resolve to undefined", async () => {
    route("/chaos/no-content", () => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl });
    await expect(client.request("DELETE", "/chaos/no-content")).resolves.toBeUndefined();
  });

  test("empty 200 body resolves to undefined", async () => {
    route("/chaos/empty-200", () => new Response("", { status: 200 }));
    const client = new OrchidClient({ baseUrl });
    await expect(client.request("GET", "/chaos/empty-200")).resolves.toBeUndefined();
  });

  test("401 is not retried", async () => {
    route("/chaos/401", () => json({ detail: "Invalid token" }, 401));
    const client = new OrchidClient({ baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.request("GET", "/chaos/401").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(hits.get("/chaos/401")).toBe(1);
  });

  test("the mock is stateful: each request observes the mutated counter", async () => {
    let counter = 0;
    route("/chaos/counter", () => {
      counter += 1;
      return json({ counter });
    });
    const client = new OrchidClient({ baseUrl });
    await expect(client.request("GET", "/chaos/counter")).resolves.toEqual({ counter: 1 });
    await expect(client.request("GET", "/chaos/counter")).resolves.toEqual({ counter: 2 });
    await expect(client.request("GET", "/chaos/counter")).resolves.toEqual({ counter: 3 });
  });

  test("request body and query string reach the mock", async () => {
    route("/chaos/echo", async (req) => {
      const body = await req.text();
      const url = new URL(req.url);
      return json({ body, limit: url.searchParams.get("limit"), method: req.method });
    });
    const client = new OrchidClient({ baseUrl });
    const echoed = await client.request<{ body: string; limit: string; method: string }>("POST", "/chaos/echo", {
      query: { limit: 7 },
      body: { name: "leaf-01" },
    });
    expect(echoed.limit).toBe("7");
    expect(echoed.method).toBe("POST");
    expect(JSON.parse(echoed.body)).toEqual({ name: "leaf-01" });
  });

  test("a transient network failure is retried", async () => {
    let attempts = 0;
    const flaky = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("network down");
      }
      return globalThis.fetch(input, init);
    };
    route("/chaos/flaky", () => json({ ok: true }));
    const client = new OrchidClient({ baseUrl, fetch: flaky, baseDelayMs: 1 });
    await expect(client.request("GET", "/chaos/flaky")).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("concurrent requests are isolated", async () => {
    route("/chaos/concurrent", (_req, attempt) => json({ attempt }));
    const client = createClient({ baseUrl });
    const results = await Promise.all([
      client.request<{ attempt: number }>("GET", "/chaos/concurrent"),
      client.request<{ attempt: number }>("GET", "/chaos/concurrent"),
      client.request<{ attempt: number }>("GET", "/chaos/concurrent"),
    ]);
    const observed = results.map((entry) => entry.attempt).sort((a, b) => a - b);
    expect(observed).toEqual([1, 2, 3]);
    expect(new Set(observed).size).toBe(3);
  });

  test("path parameters are encoded into the request URL", async () => {
    route("/chaos/path/seg%20one", () => json({ ok: true }));
    const client = new OrchidClient({ baseUrl });
    const hitsBefore = hits.get("/chaos/path/seg%20one") ?? 0;
    await expect(client.request("GET", "/chaos/path/{id}", { path: { id: "seg one" } })).resolves.toEqual({ ok: true });
    expect(hits.get("/chaos/path/seg%20one")).toBe(hitsBefore + 1);
  });
});
