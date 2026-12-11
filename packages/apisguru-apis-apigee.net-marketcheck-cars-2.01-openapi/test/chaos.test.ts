import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

type Handler = (req: Request, url: URL, hit: number) => Response | Promise<Response>;

interface Recorded {
  method: string;
  url: string;
  body: string;
  contentType: string | null;
}

interface Harness {
  baseUrl: string;
  hits: Map<string, number>;
  requests: Recorded[];
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

async function withMock(handler: Handler, fn: (harness: Harness) => Promise<void>): Promise<void> {
  const hits = new Map<string, number>();
  const requests: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const key = `${req.method} ${url.pathname}`;
      const hit = (hits.get(key) ?? 0) + 1;
      hits.set(key, hit);
      let body = "";
      if (req.method !== "GET" && req.method !== "HEAD") {
        body = await req.clone().text();
      }
      requests.push({
        method: req.method,
        url: url.toString(),
        body,
        contentType: req.headers.get("Content-Type"),
      });
      return handler(req, url, hit);
    },
  });
  try {
    await fn({ baseUrl: `http://127.0.0.1:${server.port}`, hits, requests });
  } finally {
    await server.stop(true);
  }
}

const hitCount = (harness: Harness, path: string): number => harness.hits.get(`GET ${path}`) ?? 0;

describe("stateful 429 rate limits", () => {
  test("retries a 429 honouring Retry-After, then succeeds", async () => {
    await withMock(
      (_req, _url, hit) =>
        hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.02" }) : json({ num_found: 1 }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const started = Date.now();
        const page = await client.searchActiveCars({ make: "ford" });
        expect(page.num_found).toBe(1);
        expect(hitCount(harness, "/search/car/active")).toBe(2);
        expect(Date.now() - started).toBeGreaterThanOrEqual(10);
      }
    );
  });

  test("surfaces the 429 ApiError once retries are exhausted", async () => {
    await withMock(
      () => json({ message: "quota" }, 429, { "Retry-After": "0" }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const error = await client.getDailyStats().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.body).toEqual({ message: "quota" });
        }
        expect(hitCount(harness, "/stats/car")).toBe(3);
      }
    );
  });

  test("a hostile Retry-After value falls back to bounded exponential backoff", async () => {
    await withMock(
      (_req, _url, hit) => (hit === 1 ? json({}, 429, { "Retry-After": "not-a-number" }) : json({ units_for_sale: 2 })),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 1 });
        const stats = await client.getDailyStats();
        expect(stats.units_for_sale).toBe(2);
        expect(hitCount(harness, "/stats/car")).toBe(2);
      }
    );
  });
});

describe("transient 502/503/504 outages", () => {
  test("retries 502 then 503 then succeeds", async () => {
    await withMock(
      (_req, _url, hit) => {
        if (hit === 1) return json({ message: "bad gateway" }, 502);
        if (hit === 2) return json({ message: "unavailable" }, 503);
        return json({ num_found: 3, listings: [{ id: "a" }] });
      },
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 3 });
        const page = await client.searchActiveCars();
        expect(page.num_found).toBe(3);
        expect(hitCount(harness, "/search/car/active")).toBe(3);
      }
    );
  });

  test("retries 504 gateway timeouts", async () => {
    await withMock(
      (_req, _url, hit) => (hit === 1 ? json({ message: "timeout" }, 504) : json({ mds: 12 })),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 1 });
        const mds = await client.getMDS({ vin: "1FTFW1EF3EKE57182" });
        expect(mds.mds).toBe(12);
        expect(hitCount(harness, "/mds/car")).toBe(2);
      }
    );
  });

  test("does not retry a 400 client error", async () => {
    await withMock(
      () => json({ message: "bad request" }, 400),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 3 });
        await expect(client.getPopularCars("used")).rejects.toThrow("HTTP 400");
        expect(hitCount(harness, "/popular/cars")).toBe(1);
      }
    );
  });

  test("does not retry a 401 without an OAuth wrapper", async () => {
    await withMock(
      () => json({ message: "unauthorized" }, 401),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, maxRetries: 3 });
        await expect(client.getDailyStats()).rejects.toThrow("HTTP 401");
        expect(hitCount(harness, "/stats/car")).toBe(1);
      }
    );
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is an ApiError", async () => {
    await withMock(
      () => new Response("{not-json", { status: 200 }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, maxRetries: 0 });
        const error = await client.getSalesCount().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toContain("Malformed JSON");
          expect(error.body).toBe("{not-json");
        }
      }
    );
  });

  test("malformed JSON on a 500 keeps the raw text as the error body", async () => {
    await withMock(
      () => new Response("<html>boom</html>", { status: 500 }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, maxRetries: 0 });
        const error = await client.getDailyStats().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(500);
          expect(error.body).toBe("<html>boom</html>");
        }
      }
    );
  });

  test("an empty 204 response resolves to undefined", async () => {
    await withMock(
      () => new Response(null, { status: 204 }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, maxRetries: 0 });
        await expect(client.getDailyStats()).resolves.toBeUndefined();
      }
    );
  });

  test("an empty 200 body resolves to undefined", async () => {
    await withMock(
      () => new Response("", { status: 200 }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, maxRetries: 0 });
        await expect(client.getDailyStats()).resolves.toBeUndefined();
      }
    );
  });

  test("a network failure is retried and then rethrown", async () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1", baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getDailyStats()).rejects.toThrow();
  });
});

describe("retry idempotency across attempts", () => {
  test("a retried POST resends the identical JSON body", async () => {
    await withMock(
      (_req, _url, hit) =>
        hit === 1 ? json({ message: "unavailable" }, 503) : json({ num_ranked: 2, ranked_listings: [] }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 1 });
        const ranked = await client.rankCar({ listing_ids: ["a", "b"] });
        expect(ranked.num_ranked).toBe(2);
        expect(harness.requests).toHaveLength(2);
        expect(harness.requests[0]?.method).toBe("POST");
        expect(harness.requests[0]?.contentType).toBe("application/json");
        expect(harness.requests[0]?.body).toBe('{"listing_ids":["a","b"]}');
        expect(harness.requests[1]?.body).toBe('{"listing_ids":["a","b"]}');
      }
    );
  });

  test("query parameters survive every retry attempt", async () => {
    await withMock(
      (_req, _url, hit) => (hit < 3 ? json({}, 503) : json({ num_found: 0 })),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, apiKey: "key-1", baseDelayMs: 1, maxRetries: 2 });
        await client.searchActiveCars({ make: "ford", rows: 2 });
        const urls = harness.requests.map((entry) => new URL(entry.url));
        expect(urls).toHaveLength(3);
        for (const url of urls) {
          expect(url.searchParams.get("make")).toBe("ford");
          expect(url.searchParams.get("rows")).toBe("2");
          expect(url.searchParams.get("api_key")).toBe("key-1");
        }
      }
    );
  });

  test("concurrent requests keep independent retry state", async () => {
    await withMock(
      (_req, url, hit) =>
        url.pathname === "/stats/car" && hit === 1 ? json({}, 503) : json({ ok: url.pathname, hit }),
      async (harness) => {
        const client = createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const results = await Promise.all([client.getDailyStats(), client.getDailyStats(), client.getSalesCount()]);
        expect(results).toHaveLength(3);
        expect(hitCount(harness, "/stats/car")).toBe(3);
        expect(hitCount(harness, "/sales/car")).toBe(1);
      }
    );
  });
});

describe("MCP edge cases under chaos", () => {
  test("an MCP tool reports a persistent 503 as an error result", async () => {
    await withMock(
      () => json({ message: "down" }, 503),
      async (harness) => {
        const server = createMcpServer(createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
        const result = await server.callTool("get_daily_stats", {});
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text.startsWith("503:")).toBe(true);
        expect(hitCount(harness, "/stats/car")).toBe(2);
      }
    );
  });

  test("an MCP tool succeeds after a transient 502", async () => {
    await withMock(
      (_req, _url, hit) => (hit === 1 ? json({}, 502) : json({ num_found: 1, listings: [{ id: "z" }] })),
      async (harness) => {
        const server = createMcpServer(createClient({ baseUrl: harness.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
        const result = await server.callTool("search_active_cars", { make: "honda" });
        expect(result.isError).toBeUndefined();
        expect(JSON.parse(String(result.content[0]?.text))).toEqual({ num_found: 1, listings: [{ id: "z" }] });
        expect(hitCount(harness, "/search/car/active")).toBe(2);
      }
    );
  });

  test("an MCP tool surfaces malformed JSON as an error result", async () => {
    await withMock(
      () => new Response("{oops", { status: 200 }),
      async (harness) => {
        const server = createMcpServer(createClient({ baseUrl: harness.baseUrl, maxRetries: 0 }));
        const result = await server.callTool("get_daily_stats", {});
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text).toContain("Malformed JSON");
      }
    );
  });
});
