import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, CatalogClient, type USqlDatabaseList } from "../src/client";

/**
 * Stateful chaos smoke suite: a real local HTTP server whose behaviour changes
 * per request (429 with Retry-After, 502/503/504 outage, a hang, malformed
 * JSON, an empty 204, a plain-text 500) exercises the SDK retry, timeout and
 * abort paths end to end.
 */

const hits = new Map<string, number>();
const seen: string[] = [];

function hit(key: string): number {
  const next = (hits.get(key) ?? 0) + 1;
  hits.set(key, next);
  return next;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      const url = new URL(request.url);
      seen.push(`${request.method} ${url.pathname}${url.search}`);
      const scenario = url.searchParams.get("$filter") ?? "";
      switch (scenario) {
        case "rate-limit": {
          if (hit("rate-limit") <= 2) {
            return json({ message: "slow down" }, 429, { "Retry-After": "0" });
          }
          return json({ value: [{ databaseName: "master" }] });
        }
        case "outage": {
          const attempt = hit("outage");
          const statuses = [502, 503, 504];
          const status = statuses[attempt - 1];
          if (status !== undefined) {
            return new Response(`upstream-${status}`, { status });
          }
          return json({ value: [{ databaseName: "recovered" }] });
        }
        case "permanent-outage": {
          hit("permanent-outage");
          return json({ message: "still down" }, 503);
        }
        case "hang": {
          hit("hang");
          return new Promise<Response>(() => {
            /* never settles: the client timeout must cut it off */
          });
        }
        case "malformed": {
          hit("malformed");
          return new Response('{"value": [', { status: 200, headers: { "Content-Type": "application/json" } });
        }
        case "empty": {
          hit("empty");
          return new Response(null, { status: 204 });
        }
        case "text-error": {
          hit("text-error");
          return new Response("plain text failure", { status: 500 });
        }
        case "slow-success": {
          return Bun.sleep(60).then(() => json({ value: [] }));
        }
        case "retry-after-seconds": {
          if (hit("retry-after-seconds") === 1) {
            return new Response(null, { status: 429, headers: { "Retry-After": "0.05" } });
          }
          return json({ value: [] });
        }
        case "retry-after-invalid": {
          if (hit("retry-after-invalid") === 1) {
            return new Response(null, { status: 503, headers: { "Retry-After": "later" } });
          }
          return json({ value: [] });
        }
        case "retry-after-long": {
          hit("retry-after-long");
          return new Response(null, { status: 429, headers: { "Retry-After": "0.3" } });
        }
        default:
          return json({ value: [] });
      }
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  hits.clear();
  seen.length = 0;
});

function client(options: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): CatalogClient {
  return new CatalogClient({
    baseUrl,
    baseDelayMs: options.baseDelayMs ?? 1,
    maxRetries: options.maxRetries ?? 3,
    timeoutMs: options.timeoutMs ?? 2000,
  });
}

describe("chaos: stateful HTTP mock", () => {
  test("429 responses are retried with Retry-After until the call succeeds", async () => {
    const result = await client().listDatabases({ filter: "rate-limit" });
    expect(result).toEqual({ value: [{ databaseName: "master" }] } as USqlDatabaseList);
    expect(hits.get("rate-limit")).toBe(3);
  });

  test("every retry re-sends the identical method, path and query string", async () => {
    await client().listDatabases({ filter: "rate-limit" });
    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(1);
    expect(seen.every((entry) => entry.startsWith("GET /catalog/usql/databases"))).toBe(true);
    expect(seen.every((entry) => entry.includes("api-version=2015-10-01-preview"))).toBe(true);
  });

  test("502, 503 and 504 are treated as transient and retried in order", async () => {
    const result = await client({ maxRetries: 3 }).listDatabases({ filter: "outage" });
    expect(result).toEqual({ value: [{ databaseName: "recovered" }] } as USqlDatabaseList);
    expect(hits.get("outage")).toBe(4);
  });

  test("an exhausted 503 surfaces as ApiError carrying the status and body", async () => {
    const error = await client({ maxRetries: 2 }).listDatabases({ filter: "permanent-outage" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "still down" });
    }
    expect(hits.get("permanent-outage")).toBe(3);
  });

  test("a hanging endpoint is cut off by the per-attempt timeout", async () => {
    const started = Date.now();
    const error = await client({ timeoutMs: 25, maxRetries: 1 }).listDatabases({ filter: "hang" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("abort");
    }
    expect(Date.now() - started).toBeLessThan(1000);
    expect(hits.get("hang")).toBe(2);
  });

  test("malformed JSON on a 2xx response is rejected, never returned as data", async () => {
    const error = await client({ maxRetries: 0 }).listDatabases({ filter: "malformed" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
    expect(hits.get("malformed")).toBe(1);
  });

  test("an empty 204 response resolves to undefined without retrying", async () => {
    const result = await client().listDatabases({ filter: "empty" });
    expect(result).toBeUndefined();
    expect(hits.get("empty")).toBe(1);
  });

  test("a 500 with a plain text body is not retried and keeps the text body", async () => {
    const error = await client({ maxRetries: 3 }).listDatabases({ filter: "text-error" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("plain text failure");
    }
    expect(hits.get("text-error")).toBe(1);
  });

  test("a fractional Retry-After is interpreted as seconds", async () => {
    const started = Date.now();
    await client().listDatabases({ filter: "retry-after-seconds" });
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(hits.get("retry-after-seconds")).toBe(2);
  });

  test("an unparseable Retry-After falls back to the exponential base delay", async () => {
    const started = Date.now();
    await client({ baseDelayMs: 5 }).listDatabases({ filter: "retry-after-invalid" });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(hits.get("retry-after-invalid")).toBe(2);
  });

  test("an already aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await client().listDatabases({ filter: "rate-limit" }, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Request aborted");
    }
    expect(seen).toHaveLength(0);
  });

  test("aborting during the 429 backoff stops the retry loop", async () => {
    const controller = new AbortController();
    const pending = client().listDatabases({ filter: "retry-after-long" }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 25);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("aborted");
    }
    expect(hits.get("retry-after-long")).toBe(1);
  });

  test("aborting one request leaves a concurrent request untouched", async () => {
    const controller = new AbortController();
    const aborted = client().listDatabases({ filter: "slow-success" }, { signal: controller.signal });
    const healthy = client().listDatabases({ filter: "slow-success" });
    setTimeout(() => controller.abort(), 10);
    const error = await aborted.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    await expect(healthy).resolves.toEqual({ value: [] });
  });

  test("a client pointing at the mock server reports the real origin", async () => {
    const instance = client();
    expect(instance.buildUrl("/catalog/usql/databases").origin).toBe(baseUrl);
  });
});
