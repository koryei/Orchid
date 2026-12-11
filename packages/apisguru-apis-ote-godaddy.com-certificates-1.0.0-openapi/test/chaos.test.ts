/**
 * Stateful chaos mock HTTP suite.
 *
 * A real `Bun.serve` mock mutates its behaviour per request so every SDK
 * resilience path (429 backoff, 502/503/504 outages, timeouts, malformed JSON,
 * empty 204 bodies) is exercised against a genuine socket.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, CertificatesClient, type Certificate } from "../src/client";

type Handler = (req: Request, hit: number) => Response | Promise<Response>;

const counters = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const issued: Certificate = {
  certificateId: "cert-1",
  status: "ISSUED",
  contact: { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" },
  period: 1,
  createdAt: "2024-01-01T00:00:00Z",
  productType: "DV_SSL",
};

const hang: Handler = async () => {
  await sleep(3_000);
  return json(issued);
};

const routes: Record<string, Handler> = {
  "rate-limit": (_req, hit) =>
    hit <= 2 ? json({ code: "RATE_LIMITED" }, 429, { "Retry-After": "0.05" }) : json(issued),
  "rate-limit-exhausted": () => json({ code: "RATE_LIMITED", message: "slow down" }, 429, { "Retry-After": "0.01" }),
  outage: (_req, hit) => {
    if (hit === 1) return json({ code: "BAD_GATEWAY" }, 502);
    if (hit === 2) return json({ code: "UNAVAILABLE" }, 503);
    if (hit === 3) return json({ code: "TIMEOUT" }, 504);
    return json(issued);
  },
  "outage-exhausted": () => json({ code: "UNAVAILABLE", message: "down" }, 503),
  "hang-once": async (_req, hit) => {
    if (hit === 1) {
      await sleep(3_000);
    }
    return json(issued);
  },
  "hang-single": hang,
  "hang-caller": hang,
  "hang-pre": hang,
  malformed: () => new Response("{not-json", { status: 200 }),
  "malformed-error": () => new Response("<html>oops</html>", { status: 500 }),
  empty: () => new Response(null, { status: 204 }),
  "server-error": () => json({ code: "INTERNAL", message: "boom" }, 500),
  "not-found": () => json({ code: "NOT_FOUND", message: "missing" }, 404),
  "retry-after-clamp": () => json({ code: "RATE_LIMITED" }, 429, { "Retry-After": "120" }),
};

function handlerFor(req: Request): Promise<Response> | Response {
  const key = new URL(req.url).pathname.split("/")[3] ?? "";
  const hit = (counters.get(key) ?? 0) + 1;
  counters.set(key, hit);
  if (key.startsWith("rate-limit-") && key !== "rate-limit-exhausted") {
    return hit === 1 ? json({ code: "RATE_LIMITED" }, 429, { "Retry-After": "0.01" }) : json(issued);
  }
  const route = routes[key];
  return route ? route(req, hit) : json(issued);
}

beforeAll(() => {
  server = Bun.serve({ port: 0, fetch: handlerFor });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): CertificatesClient {
  return new CertificatesClient({
    baseUrl,
    maxRetries: overrides.maxRetries ?? 3,
    baseDelayMs: overrides.baseDelayMs ?? 1,
    timeoutMs: overrides.timeoutMs ?? 2_000,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("backs off using Retry-After then succeeds", async () => {
    const started = Date.now();
    const result = await client().certificateGet("rate-limit");
    const elapsed = Date.now() - started;
    expect(result.certificateId).toBe("cert-1");
    expect(elapsed).toBeGreaterThanOrEqual(80);
  });

  test("surfaces ApiError with the upstream code once retries are exhausted", async () => {
    const error = await client({ maxRetries: 2 })
      .certificateGet("rate-limit-exhausted")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.code).toBe("RATE_LIMITED");
      expect(error.message).toBe("slow down");
    }
    expect(counters.get("rate-limit-exhausted")).toBe(3);
  });

  test("clamps a hostile Retry-After to the 2 second ceiling", async () => {
    const started = Date.now();
    await client({ maxRetries: 1 })
      .certificateGet("retry-after-clamp")
      .catch(() => undefined);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1_800);
    expect(elapsed).toBeLessThan(6_000);
    expect(counters.get("retry-after-clamp")).toBe(2);
  });

  test("concurrent callers each observe their own rate-limit budget", async () => {
    const c = client({ maxRetries: 4 });
    const results = await Promise.all([
      c.certificateGet("rate-limit-a"),
      c.certificateGet("rate-limit-b"),
      c.certificateGet("rate-limit-c"),
    ]);
    expect(results.map((entry) => entry.certificateId)).toEqual(["cert-1", "cert-1", "cert-1"]);
    expect(["rate-limit-a", "rate-limit-b", "rate-limit-c"].map((key) => counters.get(key))).toEqual([2, 2, 2]);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries the whole outage sequence and succeeds", async () => {
    const result = await client().certificateGet("outage");
    expect(result.status).toBe("ISSUED");
    expect(counters.get("outage")).toBe(4);
  });

  test("gives up on a sustained outage with the last status", async () => {
    const error = await client({ maxRetries: 1 })
      .certificateGet("outage-exhausted")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 503).toBe(true);
    expect(counters.get("outage-exhausted")).toBe(2);
  });

  test("does not retry a 500 server error", async () => {
    const error = await client().certificateGet("server-error").catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 500).toBe(true);
    expect(counters.get("server-error")).toBe(1);
  });

  test("does not retry a 404", async () => {
    const error = await client().certificateGet("not-found").catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 404).toBe(true);
    expect(counters.get("not-found")).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after timeoutMs and retries", async () => {
    const result = await client({ timeoutMs: 60, maxRetries: 2 }).certificateGet("hang-once");
    expect(result.certificateId).toBe("cert-1");
    expect(counters.get("hang-once")).toBe(2);
  });

  test("fails fast when a hanging request times out and is not retried", async () => {
    const started = Date.now();
    const error = await client({ timeoutMs: 40, maxRetries: 0 })
      .certificateGet("hang-single")
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("honours a caller AbortController signal", async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const started = Date.now();
    const error = await client({ timeoutMs: 5_000, maxRetries: 0 })
      .certificateGet("hang-caller", { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("a pre-aborted signal fails immediately without waiting for the timeout", async () => {
    const controller = new AbortController();
    controller.abort();
    const started = Date.now();
    const error = await client({ timeoutMs: 5_000, maxRetries: 0 })
      .certificateGet("hang-pre", { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    await expect(client().certificateGet("malformed")).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body for a malformed error response", async () => {
    const error = await client().certificateGet("malformed-error").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("treats an empty 204 as undefined", async () => {
    const result = await client().certificateCancel("empty");
    expect(result).toBeUndefined();
  });

  test("keeps 204 idempotent across repeated calls", async () => {
    const c = client();
    await expect(c.certificateCallbackDelete("empty")).resolves.toBeUndefined();
    await expect(c.certificateVerifydomaincontrol("empty")).resolves.toBeUndefined();
  });
});
