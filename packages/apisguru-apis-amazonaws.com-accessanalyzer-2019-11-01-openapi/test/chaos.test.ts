import { describe, expect, test } from "bun:test";
import { AccessAnalyzerApiError, AccessAnalyzerClient } from "../src/client";

interface ChaosServer {
  readonly url: string;
  readonly hits: number;
  stop(): void;
}

type Handler = (request: Request, hit: number) => Response | Promise<Response>;

/** Real HTTP server whose reply changes with every request it receives. */
function chaosServer(handler: Handler): ChaosServer {
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      hits += 1;
      return handler(request, hits);
    },
  });
  return {
    get url(): string {
      return `http://127.0.0.1:${server.port}`;
    },
    get hits(): number {
      return hits;
    },
    stop(): void {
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

/** A reply that never arrives until the client aborts the request. */
function hangUntilAborted(request: Request): Promise<Response> {
  const late = (): Response => new Response("late", { status: 200 });
  return new Promise<Response>((resolve) => {
    if (request.signal.aborted) {
      resolve(late());
      return;
    }
    request.signal.addEventListener("abort", () => resolve(late()), { once: true });
  });
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("waits for Retry-After and then succeeds", async () => {
    const server = chaosServer((_request, hit) =>
      hit === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0.05" } })
        : json({ analyzers: [] })
    );
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 2 });
      const started = Date.now();
      const res = await client.listAnalyzers();
      expect(res.analyzers).toEqual([]);
      expect(server.hits).toBe(2);
      expect(Date.now() - started).toBeGreaterThanOrEqual(30);
    } finally {
      server.stop();
    }
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const retryAt = new Date(Date.now() + 1500).toUTCString();
    const server = chaosServer((_request, hit) =>
      hit === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": retryAt } })
        : json({ analyzers: [] })
    );
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 1 });
      const started = Date.now();
      await client.listAnalyzers();
      const elapsed = Date.now() - started;
      expect(server.hits).toBe(2);
      expect(elapsed).toBeGreaterThanOrEqual(300);
      expect(elapsed).toBeLessThan(2500);
    } finally {
      server.stop();
    }
  });

  test("falls back to linear backoff for a non-numeric Retry-After", async () => {
    const server = chaosServer((_request, hit) =>
      hit === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "later" } })
        : json({ analyzers: [] })
    );
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 1 });
      const started = Date.now();
      await client.listAnalyzers();
      expect(server.hits).toBe(2);
      expect(Date.now() - started).toBeLessThan(1000);
    } finally {
      server.stop();
    }
  });

  test("gives up after maxRetries and reports the 429 status", async () => {
    const server = chaosServer(
      () => new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
    );
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 1 });
      let caught: unknown;
      try {
        await client.listAnalyzers();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(AccessAnalyzerApiError);
      expect((caught as AccessAnalyzerApiError).status).toBe(429);
      expect(server.hits).toBe(2);
    } finally {
      server.stop();
    }
  });
});

describe("chaos: 5xx transient outages", () => {
  test("retries 502, 503, 504 and 500 before succeeding", async () => {
    const statuses = [502, 503, 504, 500];
    const server = chaosServer((_request, hit) => {
      const status = statuses[hit - 1];
      return status === undefined
        ? json({ analyzer: { name: "a1", arn: "arn:aws:access-analyzer:us-east-1:1:analyzer/a1" } })
        : new Response("outage", { status });
    });
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 4 });
      const res = await client.getAnalyzer({ analyzerName: "a1" });
      expect(res.analyzer.name).toBe("a1");
      expect(server.hits).toBe(5);
    } finally {
      server.stop();
    }
  });

  test("exposes the last body when a 503 outage never clears", async () => {
    const server = chaosServer(() => new Response("unavailable", { status: 503 }));
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 1 });
      let caught: unknown;
      try {
        await client.getAnalyzer({ analyzerName: "a1" });
      } catch (error) {
        caught = error;
      }
      const apiError = caught as AccessAnalyzerApiError;
      expect(apiError.status).toBe(503);
      expect(apiError.body).toBe("unavailable");
      expect(server.hits).toBe(2);
    } finally {
      server.stop();
    }
  });

  test("does not retry a permanent 400", async () => {
    const server = chaosServer(() => json({ message: "bad request" }, 400));
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 3 });
      await expect(client.listAnalyzers()).rejects.toBeInstanceOf(AccessAnalyzerApiError);
      expect(server.hits).toBe(1);
    } finally {
      server.stop();
    }
  });

  test("keeps method and body identical across retries", async () => {
    const seen: string[] = [];
    const server = chaosServer(async (request, hit) => {
      seen.push(`${request.method} ${await request.text()}`);
      return hit === 1
        ? new Response("retry", { status: 429, headers: { "Retry-After": "0" } })
        : json({});
    });
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 1 });
      await client.applyArchiveRule({
        analyzerArn: "arn:aws:access-analyzer:us-east-1:1:analyzer/a1",
        ruleName: "r1",
      });
      expect(seen).toHaveLength(2);
      expect(seen[0]).toBe(seen[1]);
      expect(seen[0]?.startsWith("PUT ")).toBe(true);
    } finally {
      server.stop();
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request once the timeout elapses", async () => {
    const server = chaosServer((request) => hangUntilAborted(request));
    try {
      const client = new AccessAnalyzerClient({
        baseUrl: server.url,
        timeoutMs: 20,
        maxRetries: 0,
      });
      await expect(client.listAnalyzers()).rejects.toThrow();
    } finally {
      server.stop();
    }
  });

  test("retries after a timeout when retries remain", async () => {
    const server = chaosServer((request, hit) =>
      hit === 1 ? hangUntilAborted(request) : json({ analyzers: [] })
    );
    try {
      const client = new AccessAnalyzerClient({
        baseUrl: server.url,
        timeoutMs: 20,
        maxRetries: 1,
      });
      const res = await client.listAnalyzers();
      expect(res.analyzers).toEqual([]);
      expect(server.hits).toBe(2);
    } finally {
      server.stop();
    }
  });

  test("stops retrying as soon as the external signal aborts", async () => {
    const server = chaosServer((request) => hangUntilAborted(request));
    try {
      const controller = new AbortController();
      const client = new AccessAnalyzerClient({
        baseUrl: server.url,
        maxRetries: 3,
        timeoutMs: 5_000,
        signal: controller.signal,
      });
      setTimeout(() => controller.abort(), 20);
      const started = Date.now();
      await expect(client.listAnalyzers()).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(1000);
    } finally {
      server.stop();
    }
  });

  test("an abort cancels the retry backoff sleep", async () => {
    const server = chaosServer(
      () => new Response("slow down", { status: 429, headers: { "Retry-After": "5" } })
    );
    try {
      const controller = new AbortController();
      const client = new AccessAnalyzerClient({
        baseUrl: server.url,
        maxRetries: 3,
        signal: controller.signal,
      });
      setTimeout(() => controller.abort(), 20);
      const started = Date.now();
      await expect(client.listAnalyzers()).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(600);
    } finally {
      server.stop();
    }
  });

  test("retries a transport failure and then succeeds", async () => {
    const server = chaosServer(() => json({ analyzers: [] }));
    try {
      let failures = 1;
      const flaky = (async (
        input: string | URL | Request,
        init?: RequestInit
      ): Promise<Response> => {
        if (failures > 0) {
          failures -= 1;
          throw new TypeError("network down");
        }
        return fetch(input, init);
      }) as unknown as typeof globalThis.fetch;
      const client = new AccessAnalyzerClient({
        baseUrl: server.url,
        fetch: flaky,
        maxRetries: 2,
      });
      const res = await client.listAnalyzers();
      expect(res.analyzers).toEqual([]);
      expect(server.hits).toBe(1);
    } finally {
      server.stop();
    }
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns a malformed JSON body as raw text", async () => {
    const server = chaosServer(() => new Response("{not json", { status: 200 }));
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url });
      const res: unknown = await client.listAnalyzers();
      expect(res).toBe("{not json");
    } finally {
      server.stop();
    }
  });

  test("keeps a malformed error body on the thrown error", async () => {
    const server = chaosServer(() => new Response("{oops", { status: 400 }));
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url });
      let caught: unknown;
      try {
        await client.listAnalyzers();
      } catch (error) {
        caught = error;
      }
      const apiError = caught as AccessAnalyzerApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.body).toBe("{oops");
    } finally {
      server.stop();
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const server = chaosServer(() => new Response(null, { status: 204 }));
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url });
      const res: unknown = await client.deleteAnalyzer({ analyzerName: "a1" });
      expect(res).toBeUndefined();
    } finally {
      server.stop();
    }
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = chaosServer(() => new Response("", { status: 200 }));
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url });
      const res: unknown = await client.listAnalyzers();
      expect(res).toBeUndefined();
    } finally {
      server.stop();
    }
  });
});

describe("chaos: concurrent stateful traffic", () => {
  test("each concurrent call keeps its own retry state", async () => {
    const attempts = new Map<string, number>();
    const server = chaosServer((request) => {
      const id = request.headers.get("X-Request-Id") ?? "none";
      const count = (attempts.get(id) ?? 0) + 1;
      attempts.set(id, count);
      return count === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : json({ id, analyzers: [] });
    });
    try {
      const client = new AccessAnalyzerClient({ baseUrl: server.url, maxRetries: 2 });
      const ids = ["a", "b", "c", "d", "e"];
      const results = await Promise.all(
        ids.map((id) => client.listAnalyzers(undefined, { headers: { "X-Request-Id": id } }))
      );
      expect(results.map((r) => (r as unknown as { id: string }).id)).toEqual(ids);
      expect(server.hits).toBe(ids.length * 2);
      expect([...attempts.values()]).toEqual([2, 2, 2, 2, 2]);
    } finally {
      server.stop();
    }
  });
});
