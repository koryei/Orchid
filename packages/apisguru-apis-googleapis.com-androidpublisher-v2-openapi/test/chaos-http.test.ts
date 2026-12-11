import { describe, expect, test } from "bun:test";
import { AndroidPublisherClient, ApiError } from "../src/client";

type Handler = (req: Request, url: URL) => Response | Promise<Response>;

interface TestServer {
  readonly baseUrl: string;
  readonly stop: () => void;
}

function startServer(handler: Handler): TestServer {
  const server = Bun.serve({
    port: 0,
    fetch: (req) => handler(req, new URL(req.url)),
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}/androidpublisher/v2/applications`,
    stop: () => {
      server.stop(true);
    },
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function withServer<T>(handler: Handler, run: (server: TestServer) => Promise<T>): Promise<T> {
  const server = startServer(handler);
  try {
    return await run(server);
  } finally {
    server.stop();
  }
}

function clientFor(server: TestServer, extra: Record<string, unknown> = {}): AndroidPublisherClient {
  return new AndroidPublisherClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    ...extra,
  });
}

describe("chaos: transient HTTP failures", () => {
  test("429 with Retry-After is honoured before the retry succeeds", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return hits === 1
          ? json({ error: "rate limited" }, 429, { "Retry-After": "0.05" })
          : json({ id: "after-backoff" });
      },
      async (server) => {
        const client = clientFor(server);
        const started = performance.now();
        const edit = await client.editsGet("com.example.app", "e1");
        const elapsed = performance.now() - started;
        expect(edit.id).toBe("after-backoff");
        expect(hits).toBe(2);
        expect(elapsed).toBeGreaterThanOrEqual(35);
      }
    );
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return hits < 3 ? json({ error: "slow down" }, 429) : json({ id: "ok" });
      },
      async (server) => {
        const client = clientFor(server, { baseDelayMs: 5 });
        await expect(client.editsGet("com.example.app", "e1")).resolves.toEqual({ id: "ok" });
        expect(hits).toBe(3);
      }
    );
  });

  test("502 transient outage is retried and then surfaces success", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return hits === 1 ? json({ error: "bad gateway" }, 502) : json({ track: "production" });
      },
      async (server) => {
        const client = clientFor(server);
        const track = await client.editsTracksGet({ packageName: "com.example.app", editId: "e1", track: "production" });
        expect(track.track).toBe("production");
        expect(hits).toBe(2);
      }
    );
  });

  test("503 exhaustion surfaces ApiError with the parsed body", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return json({ error: "unavailable", attempt: hits }, 503);
      },
      async (server) => {
        const client = clientFor(server, { maxRetries: 1 });
        const error = await client.editsCommit("com.example.app", "e1").catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(503);
          expect(error.body).toEqual({ error: "unavailable", attempt: 2 });
        }
        expect(hits).toBe(2);
      }
    );
  });

  test("504 gateway timeout is retried exactly maxRetries times", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return json({ error: "gateway timeout" }, 504);
      },
      async (server) => {
        const client = clientFor(server, { maxRetries: 3 });
        await expect(client.editsBundlesList("com.example.app", "e1")).rejects.toThrow("HTTP 504");
        expect(hits).toBe(4);
      }
    );
  });

  test("mixed 502 then 503 then success keeps a single logical call", async () => {
    const seen: number[] = [];
    await withServer(
      () => {
        seen.push(seen.length + 1);
        if (seen.length === 1) return json({}, 502);
        if (seen.length === 2) return json({}, 503);
        return json({ reviews: [{ reviewId: "r1" }] });
      },
      async (server) => {
        const client = clientFor(server, { maxRetries: 3 });
        const result = await client.reviewsList("com.example.app");
        expect(result).toEqual({ reviews: [{ reviewId: "r1" }] });
        expect(seen).toHaveLength(3);
      }
    );
  });

  test("network errors are retried and finally rethrown", async () => {
    let hits = 0;
    const failingFetch = async (): Promise<Response> => {
      hits += 1;
      throw new TypeError("connection reset");
    };
    const client = new AndroidPublisherClient({ fetch: failingFetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.editsGet("com.example.app", "e1").catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
    expect(hits).toBe(3);
  });

  test("4xx responses are not retried", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return json({ error: { code: 404 } }, 404);
      },
      async (server) => {
        const client = clientFor(server, { maxRetries: 5 });
        await expect(client.editsGet("com.example.app", "missing")).rejects.toThrow("HTTP 404");
        expect(hits).toBe(1);
      }
    );
  });
});

describe("chaos: payload and transport edge cases", () => {
  test("malformed JSON on a 2xx response raises a descriptive ApiError", async () => {
    await withServer(
      () => new Response("{not-json", { status: 200 }),
      async (server) => {
        const client = clientFor(server, { maxRetries: 0 });
        const error = await client.editsListingsList("com.example.app", "e1").catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toBe("Malformed JSON response");
          expect(error.body).toBe("{not-json");
        }
      }
    );
  });

  test("malformed JSON on an error response is kept as raw text", async () => {
    await withServer(
      () => new Response("<html>broken</html>", { status: 500 }),
      async (server) => {
        const client = clientFor(server, { maxRetries: 0 });
        const error = await client.editsListingsList("com.example.app", "e1").catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(500);
          expect(error.body).toBe("<html>broken</html>");
        }
      }
    );
  });

  test("empty 204 responses resolve to undefined", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const client = clientFor(server);
        await expect(client.editsDelete("com.example.app", "e1")).resolves.toBeUndefined();
        await expect(client.inappproductsDelete("com.example.app", "sku-1")).resolves.toBeUndefined();
      }
    );
  });

  test("a hanging server is aborted by the per-attempt timeout", async () => {
    await withServer(
      async () => {
        await Bun.sleep(400);
        return json({ late: true });
      },
      async (server) => {
        const client = clientFor(server, { timeoutMs: 40, maxRetries: 0 });
        const started = performance.now();
        const error = await client.editsTracksList("com.example.app", "e1").catch((err: unknown) => err);
        expect(error instanceof Error).toBe(true);
        expect(performance.now() - started).toBeLessThan(350);
      }
    );
  });

  test("a caller AbortSignal cancels an in-flight request", async () => {
    await withServer(
      async () => {
        await Bun.sleep(400);
        return json({ late: true });
      },
      async (server) => {
        const controller = new AbortController();
        const client = clientFor(server, { maxRetries: 0, timeoutMs: 5_000 });
        const pending = client.editsTracksList("com.example.app", "e1", { signal: controller.signal });
        setTimeout(() => controller.abort(), 20);
        const error = await pending.catch((err: unknown) => err);
        expect(error instanceof Error).toBe(true);
      }
    );
  });

  test("concurrent requests keep independent retry state", async () => {
    const attempts = new Map<string, number>();
    await withServer(
      (_req, url) => {
        const key = url.pathname.split("/").pop() ?? "";
        const count = (attempts.get(key) ?? 0) + 1;
        attempts.set(key, count);
        return count === 1 ? json({}, 503) : json({ id: key });
      },
      async (server) => {
        const client = clientFor(server);
        const results = await Promise.all([
          client.editsGet("com.example.app", "a1"),
          client.editsGet("com.example.app", "a2"),
          client.editsGet("com.example.app", "a3"),
        ]);
        expect(results.map((entry) => entry.id)).toEqual(["a1", "a2", "a3"]);
        expect([...attempts.values()]).toEqual([2, 2, 2]);
      }
    );
  });

  test("binary bodies are forwarded untouched with the JSON content type", async () => {
    let received: string | null = null;
    await withServer(
      async (req) => {
        received = await req.text();
        return json({ ok: true });
      },
      async (server) => {
        const client = clientFor(server);
        await client.editsApksUpload("com.example.app", "e1", "raw-apk-bytes");
        expect(received).toBe("raw-apk-bytes");
      }
    );
  });

  test("query values survive a retry unchanged", async () => {
    const urls: string[] = [];
    await withServer(
      (_req, url) => {
        urls.push(url.search);
        return urls.length === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ purchases: [] });
      },
      async (server) => {
        const client = clientFor(server);
        await client.purchasesVoidedpurchasesList("com.example.app", { maxResults: 7, startTime: "10" });
        expect(urls).toHaveLength(2);
        expect(urls[0]).toBe(urls[1]);
        expect(urls[1]).toContain("maxResults=7");
      }
    );
  });
});
