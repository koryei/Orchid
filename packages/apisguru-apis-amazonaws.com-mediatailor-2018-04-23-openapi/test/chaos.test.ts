import { describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client";

interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: number;
  stop(): Promise<void>;
}

/** Start a real stateful HTTP mock whose behaviour changes per request. */
function serve(handler: (request: Request, hit: number) => Response | Promise<Response>): ChaosServer {
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      hits += 1;
      return handler(request, hits);
    },
  });
  return {
    get baseUrl(): string {
      return `http://127.0.0.1:${server.port}`;
    },
    get hits(): number {
      return hits;
    },
    stop: async () => {
      await server.stop(true);
    },
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A request that never answers, used to exercise AbortController timeouts. */
function hang(): Promise<Response> {
  return new Promise<Response>(() => {});
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 and succeeds on the next attempt", async () => {
    const server = serve((_request, hit) =>
      hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Items: [] })
    );
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
      await expect(client.listChannels()).resolves.toEqual({ Items: [] });
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("waits the Retry-After delay before retrying", async () => {
    const server = serve((_request, hit) =>
      hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.05" }) : json({ ok: true })
    );
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      const started = performance.now();
      await client.listSourceLocations();
      const elapsed = performance.now() - started;
      expect(elapsed).toBeGreaterThanOrEqual(40);
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("accepts an HTTP-date Retry-After value", async () => {
    const server = serve((_request, hit) =>
      hit === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": new Date(Date.now() - 5_000).toUTCString() })
        : json({ ok: true })
    );
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 500, maxRetries: 1 });
      const started = performance.now();
      await client.listPlaybackConfigurations();
      expect(performance.now() - started).toBeLessThan(400);
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("surfaces the 429 body once retries are exhausted", async () => {
    const server = serve(() => json({ message: "slow down" }, 429, { "Retry-After": "0" }));
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
      const error = await client.listChannels().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ message: "slow down" });
      }
      expect(server.hits).toBe(3);
    } finally {
      await server.stop();
    }
  });

  test("an unparseable Retry-After falls back to linear backoff", async () => {
    const server = serve((_request, hit) =>
      hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "later" }) : json({ ok: true })
    );
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.listSourceLocations()).resolves.toEqual({ ok: true });
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("recovers from a 502", async () => {
    const server = serve((_request, hit) => (hit === 1 ? json({ message: "bad gateway" }, 502) : json({ ok: 1 })));
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.listChannels()).resolves.toEqual({ ok: 1 });
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("recovers from a 503", async () => {
    const server = serve((_request, hit) => (hit === 1 ? json({ message: "unavailable" }, 503) : json({ ok: 2 })));
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.listSourceLocations()).resolves.toEqual({ ok: 2 });
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("recovers from a 504", async () => {
    const server = serve((_request, hit) => (hit === 1 ? json({ message: "timeout" }, 504) : json({ ok: 3 })));
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.listVodSources("src-1")).resolves.toEqual({ ok: 3 });
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("rides out a 503 then 504 then success sequence", async () => {
    const server = serve((_request, hit) => {
      if (hit === 1) return json({ message: "unavailable" }, 503);
      if (hit === 2) return json({ message: "timeout" }, 504);
      return json({ Items: [{ ChannelName: "chan-1" }] });
    });
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
      await expect(client.listChannels()).resolves.toEqual({ Items: [{ ChannelName: "chan-1" }] });
      expect(server.hits).toBe(3);
    } finally {
      await server.stop();
    }
  });

  test("surfaces a persistent 502 as ApiError", async () => {
    const server = serve(() => json({ message: "bad gateway" }, 502));
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      const error = await client.listChannels().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(502);
      }
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("retries a POST and resends the identical body", async () => {
    const bodies: string[] = [];
    const server = serve(async (request, hit) => {
      bodies.push(await request.text());
      return hit === 1 ? json({ message: "unavailable" }, 503) : json({ ChannelName: "chan-1" });
    });
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.createChannel("chan-1", { PlaybackMode: "LINEAR" })).resolves.toEqual({
        ChannelName: "chan-1",
      });
      expect(bodies).toEqual(['{"PlaybackMode":"LINEAR"}', '{"PlaybackMode":"LINEAR"}']);
    } finally {
      await server.stop();
    }
  });

  test("never retries a 4xx client error", async () => {
    const server = serve(() => json({ message: "forbidden" }, 403));
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 3 });
      await expect(client.deleteChannel("chan-1")).rejects.toThrow("HTTP 403");
      expect(server.hits).toBe(1);
    } finally {
      await server.stop();
    }
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after the per-attempt timeout", async () => {
    const server = serve(() => hang());
    try {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 25, maxRetries: 0 });
      const started = performance.now();
      const error = await client.listChannels().catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(error instanceof ApiError).toBe(false);
      expect(performance.now() - started).toBeLessThan(2_000);
      expect(server.hits).toBe(1);
    } finally {
      await server.stop();
    }
  });

  test("retries after a timeout and then succeeds", async () => {
    const server = serve((_request, hit) => (hit === 1 ? hang() : json({ ok: true })));
    try {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 25, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.listChannels()).resolves.toEqual({ ok: true });
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("a caller abort cancels an in-flight request", async () => {
    const server = serve(() => hang());
    try {
      const controller = new AbortController();
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 5_000, maxRetries: 2 });
      const pending = client.listChannels({}, { signal: controller.signal });
      setTimeout(() => controller.abort(), 20);
      const error = await pending.catch((err: unknown) => err);
      expect(error instanceof Error ? error.name : "").toBe("AbortError");
      expect(server.hits).toBe(1);
    } finally {
      await server.stop();
    }
  });

  test("an already-aborted signal sends nothing", async () => {
    const server = serve(() => json({ ok: true }));
    try {
      const controller = new AbortController();
      controller.abort();
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 2 });
      const error = await client.listChannels({}, { signal: controller.signal }).catch((err: unknown) => err);
      expect(error instanceof Error ? error.name : "").toBe("AbortError");
      expect(server.hits).toBe(0);
    } finally {
      await server.stop();
    }
  });

  test("an abort during the retry backoff stops the retry loop", async () => {
    const server = serve(() => json({ message: "slow down" }, 429, { "Retry-After": "5" }));
    try {
      const controller = new AbortController();
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 3 });
      const pending = client.listChannels({}, { signal: controller.signal });
      setTimeout(() => controller.abort(), 30);
      const started = performance.now();
      const error = await pending.catch((err: unknown) => err);
      expect(error instanceof Error ? error.name : "").toBe("AbortError");
      expect(performance.now() - started).toBeLessThan(1_000);
      expect(server.hits).toBe(1);
    } finally {
      await server.stop();
    }
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = serve(() => new Response("{not-json", { status: 200 }));
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      const error = await client.getPlaybackConfiguration("pc-1").catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(200);
        expect(error.message).toBe("Malformed JSON response");
      }
    } finally {
      await server.stop();
    }
  });

  test("keeps the real status for a non-JSON error body", async () => {
    const server = serve(() => new Response("upstream exploded", { status: 500 }));
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      const error = await client.listChannels().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(500);
        expect(error.body).toBe("upstream exploded");
      }
    } finally {
      await server.stop();
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      await expect(client.deleteChannelPolicy("chan-1")).resolves.toBeUndefined();
    } finally {
      await server.stop();
    }
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = serve(() => new Response("", { status: 200 }));
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      await expect(client.stopChannel("chan-1")).resolves.toBeUndefined();
    } finally {
      await server.stop();
    }
  });

  test("a truncated JSON stream surfaces as malformed JSON", async () => {
    const server = serve(
      () => new Response('{"Items":[{"ChannelName":"chan-1"', { status: 200, headers: { "Content-Type": "application/json" } })
    );
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      await expect(client.listChannels()).rejects.toThrow("Malformed JSON response");
    } finally {
      await server.stop();
    }
  });
});
