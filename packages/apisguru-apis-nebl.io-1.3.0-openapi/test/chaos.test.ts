import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface Hit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string | null;
}

interface MockServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  stop(): void;
}

type Handler = (request: Request, call: number) => Response | Promise<Response>;

const open: MockServer[] = [];

/** Start a real local HTTP server whose answer can depend on the request count. */
function startServer(handler: Handler): MockServer {
  const hits: Hit[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      hits.push({ method: request.method, path: url.pathname, query: url.search, body });
      return handler(request, hits.length);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${String(server.port)}/`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
  open.push(mock);
  return mock;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hang(): Promise<Response> {
  return new Promise<Response>(() => {});
}

/** Flaky fetch stub: fails with the scripted statuses before answering once. */
function scriptedFetch(script: readonly number[], finalBody = '{"synced":true}'): FetchLike {
  let call = 0;
  return async () => {
    const status = script[call] ?? 200;
    call += 1;
    if (status === 200) {
      return new Response(finalBody, { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return new Response('{"message":"scripted"}', {
      status,
      headers: { "Content-Type": "application/json", "Retry-After": "0" },
    });
  };
}

afterEach(() => {
  while (open.length > 0) {
    open.pop()?.stop();
  }
});

describe("chaos: 429 rate limiting", () => {
  test("honours a Retry-After in seconds before retrying", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ synced: true })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.getSync();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ synced: true });
    expect(server.hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("caps an oversized Retry-After at two seconds", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "quota" }, 429, { "Retry-After": "100" }) : json({ blocks: 3 })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.getStatus({ q: "getInfo" });
    const elapsed = Date.now() - started;
    expect(result).toEqual({ blocks: 3 });
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(4_000);
  });

  test("backs off exponentially when Retry-After is absent", async () => {
    const server = startServer(() => json({ message: "busy" }, 429));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 10 });
    const started = Date.now();
    const error = await client.getSync().catch((err: unknown) => err);
    const elapsed = Date.now() - started;
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toHaveLength(3);
    expect(elapsed).toBeGreaterThanOrEqual(25);
  });

  test("does not retry a 429 when maxRetries is zero", async () => {
    const server = startServer(() => json({ message: "busy" }, 429, { "Retry-After": "1" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "busy" });
    }
    expect(server.hits).toHaveLength(1);
  });

  test("a jittered Retry-After of zero falls back to the base delay", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "jitter" }, 429, { "Retry-After": "0" }) : json({ ok: 1 })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 5 });
    const started = Date.now();
    await expect(client.getSync()).resolves.toEqual({ ok: 1 });
    expect(Date.now() - started).toBeGreaterThanOrEqual(4);
    expect(server.hits).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ height: 10 })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getBlockIndex(10)).resolves.toEqual({ height: 10 });
    expect(server.hits).toHaveLength(2);
  });

  test("retries two 503 responses in a row", async () => {
    const server = startServer((_request, call) =>
      call <= 2 ? json({ message: "unavailable" }, 503) : json([{ txid: "aa" }])
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getAddressUtxos("Nabc")).resolves.toEqual([{ txid: "aa" }]);
    expect(server.hits).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "timeout" }, 504) : json({ rawtx: "0100" })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getRawTx("ff")).resolves.toEqual({ rawtx: "0100" });
    expect(server.hits).toHaveLength(2);
  });

  test("surfaces the final 503 as an ApiError after exhausting retries", async () => {
    const server = startServer(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(server.hits).toHaveLength(3);
  });

  test("does not retry a plain 500", async () => {
    const server = startServer(() => json({ message: "boom" }, 500));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 4, baseDelayMs: 1 });
    await expect(client.getSync()).rejects.toThrow("HTTP 500");
    expect(server.hits).toHaveLength(1);
  });

  test("survives a scripted 503 then 429 then 200 sequence", async () => {
    const script: Response[] = [
      json({ message: "down" }, 503),
      json({ message: "slow" }, 429),
      json({ seq: "done" }),
    ];
    const server = startServer((_request, call) => script[call - 1] ?? json({ seq: "extra" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getSync()).resolves.toEqual({ seq: "done" });
    expect(server.hits).toHaveLength(3);
  });

  test("concurrent callers all succeed against a healthy server", async () => {
    const server = startServer((request) => {
      const path = new URL(request.url).pathname;
      return path.endsWith("/balance") ? json(7) : json({ path });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 6, baseDelayMs: 1 });
    const results = await Promise.all([
      client.getSync(),
      client.getAddressBalance("Nabc"),
      client.getBlockIndex(1),
    ]);
    expect(results[0]).toEqual({ path: "/ins/sync" });
    expect(results[1]).toBe(7);
    expect(results[2]).toEqual({ path: "/ins/block-index/1" });
    expect(server.hits).toHaveLength(3);
  });

  test("concurrent callers each retry their own outage independently", async () => {
    const perPath = new Map<string, number>();
    const server = startServer((request) => {
      const path = new URL(request.url).pathname;
      const seen = (perPath.get(path) ?? 0) + 1;
      perPath.set(path, seen);
      if (path === "/ins/sync" && seen <= 2) {
        return json({ message: "down" }, 503);
      }
      return json({ path, ok: true });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const results = await Promise.all([client.getSync(), client.getBlockIndex(2)]);
    expect(results[0]).toEqual({ path: "/ins/sync", ok: true });
    expect(results[1]).toEqual({ path: "/ins/block-index/2", ok: true });
    expect(server.hits).toHaveLength(4);
  });

  test("a transport failure is retried by the injectable fetch", async () => {
    const client = new OrchidClient({
      fetch: scriptedFetch([502, 503], '{"height":99}'),
      maxRetries: 3,
      baseDelayMs: 1,
    });
    await expect(client.getSync()).resolves.toEqual({ height: 99 });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server trips the AbortController timeout", async () => {
    const server = startServer(() => hang());
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 40, maxRetries: 0 });
    const started = Date.now();
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a timeout is retried and the retry succeeds", async () => {
    const server = startServer((_request, call) => (call === 1 ? hang() : json({ synced: 1 })));
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 40, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getSync()).resolves.toEqual({ synced: 1 });
    expect(server.hits.length).toBeGreaterThanOrEqual(2);
  });

  test("a caller abort stops the in-flight request", async () => {
    const server = startServer(() => hang());
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.getSync({ signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("abort");
    }
  });

  test("a caller abort interrupts the retry backoff sleep", async () => {
    const server = startServer(() => json({ message: "busy" }, 429));
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 400 });
    const started = Date.now();
    const pending = client.getSync({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(300);
  });

  test("an already aborted signal fails immediately", async () => {
    const server = startServer(() => json({ synced: 1 }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getSync({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.hits).toHaveLength(0);
  });

  test("a one millisecond timeout aborts the very first attempt", async () => {
    const server = startServer(() => hang());
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 1, maxRetries: 0 });
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected", async () => {
    const server = startServer(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.getSync()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on a 500 keeps the raw text as the error body", async () => {
    const server = startServer(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("a truncated chunked body is reported as malformed JSON", async () => {
    const server = startServer(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"txs":[1,2'));
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.getTxs({ address: "Nabc" })).rejects.toThrow("Malformed JSON response");
  });

  test("an empty 204 resolves to null", async () => {
    const server = startServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.getAddressUtxos("Nabc")).resolves.toBeNull();
  });

  test("a 204 on a POST resolves to null", async () => {
    const server = startServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.sendTx({ rawtx: "0100" })).resolves.toBeNull();
    expect(server.hits[0]?.body).toBe(JSON.stringify({ rawtx: "0100" }));
  });

  test("an empty 200 body resolves to null", async () => {
    const server = startServer(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.getSync()).resolves.toBeNull();
  });

  test("a JSON scalar body is decoded", async () => {
    const server = startServer(() => json(0));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.getAddressBalance("Nabc")).resolves.toBe(0);
  });

  test("a malformed 200 after a 503 retry still fails loudly", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "down" }, 503) : new Response("}{", { status: 200 })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getSync()).rejects.toThrow("Malformed JSON response");
    expect(server.hits).toHaveLength(2);
  });
});

describe("chaos: stateful request bookkeeping", () => {
  test("a POST body is resent unchanged on a 503 retry", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "down" }, 503) : json({ txid: "abc" })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.sendTx({ rawtx: "0100" })).resolves.toEqual({ txid: "abc" });
    expect(server.hits).toHaveLength(2);
    expect(server.hits[0]?.body).toBe(JSON.stringify({ rawtx: "0100" }));
    expect(server.hits[1]?.body).toBe(JSON.stringify({ rawtx: "0100" }));
    expect(server.hits[1]?.method).toBe("POST");
  });

  test("query parameters survive a retry unchanged", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "slow" }, 429) : json({ pagesTotal: 1, txs: [] })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await client.getTxs({ address: "Nabc", pageNum: 2 });
    expect(server.hits).toHaveLength(2);
    expect(server.hits[0]?.path).toBe("/ins/txs");
    expect(server.hits[0]?.query).toBe("?address=Nabc&pageNum=2");
    expect(server.hits[1]?.query).toBe("?address=Nabc&pageNum=2");
  });

  test("configured headers are sent on every attempt", async () => {
    const seen: (string | null)[] = [];
    const server = startServer((request, call) => {
      seen.push(request.headers.get("x-client-id"));
      return call === 1 ? json({ message: "down" }, 503) : json({ synced: 1 });
    });
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      headers: { "X-Client-Id": "orchid" },
    });
    await client.getSync();
    expect(seen).toEqual(["orchid", "orchid"]);
  });

  test("a path parameter is percent-encoded exactly once", async () => {
    const server = startServer(() => json({ ok: true }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await client.getAddress("Nabc def");
    expect(server.hits[0]?.path).toBe("/ins/addr/Nabc%20def");
  });

  test("a retried POST never duplicates the caller's body buffer", async () => {
    const server = startServer((_request, call) =>
      call <= 2 ? json({ message: "down" }, 502) : json({ txid: "zz" })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    await client.broadcastTx({ txHex: "deadbeef" });
    const bodies = server.hits.map((hit) => hit.body);
    expect(bodies).toEqual([
      JSON.stringify({ txHex: "deadbeef" }),
      JSON.stringify({ txHex: "deadbeef" }),
      JSON.stringify({ txHex: "deadbeef" }),
    ]);
  });
});
