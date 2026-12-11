import { describe, expect, test } from "bun:test";
import { ApiError, NetworkWatcherClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const RG = "rg1";
const NW = "nw1";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: number, init: RequestInit | undefined) => Response | Promise<Response>;

/** A fetch stand-in whose behaviour changes on every call, like a flaky upstream. */
function stateful(responders: readonly Responder[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const responder = responders[Math.min(calls.length - 1, responders.length - 1)];
    if (responder === undefined) {
      throw new Error("no responder configured");
    }
    return responder(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number): Response {
  return new Response(null, { status });
}

/** A request that never answers until the client aborts it. */
function hang(): Responder {
  return (_call, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === null || signal === undefined) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

function networkError(): Responder {
  return () => {
    throw new Error("ECONNRESET");
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is honoured and the request then succeeds", async () => {
    const { fetch, calls } = stateful([
      () => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      () => json({ value: [{ name: NW }] }),
    ]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.networkWatchersListAll(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("429 with an HTTP-date Retry-After in the past retries immediately", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = stateful([
      () => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": past }),
      () => json({ value: [] }),
    ]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("an unparseable Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = stateful([
      () => json({}, 429, { "Retry-After": "not-a-date" }),
      () => json({ value: [] }),
    ]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("502 Bad Gateway is retried", async () => {
    const { fetch, calls } = stateful([() => json({}, 502), () => json({ value: [] })]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 Service Unavailable is retried", async () => {
    const { fetch, calls } = stateful([() => json({}, 503), () => json({ value: [] })]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("504 Gateway Timeout is retried", async () => {
    const { fetch, calls } = stateful([() => json({}, 504), () => json({ value: [] })]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("a mixed outage sequence eventually succeeds", async () => {
    const { fetch, calls } = stateful([
      () => json({}, 503),
      () => json({}, 429, { "Retry-After": "0" }),
      () => json({}, 502),
      () => json({ value: [{ name: NW }] }),
    ]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.networkWatchersListAll(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(4);
  });

  test("retries are exhausted into an ApiError carrying the last status", async () => {
    const { fetch, calls } = stateful([() => json({ error: { code: "GatewayTimeout" } }, 504)]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.networkWatchersListAll(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ error: { code: "GatewayTimeout" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("backoff grows with each attempt", async () => {
    const { fetch } = stateful([() => json({}, 503)]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 20, maxRetries: 2 });
    const started = performance.now();
    await expect(client.networkWatchersListAll(SUB)).rejects.toBeInstanceOf(ApiError);
    expect(performance.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("network failures are retried and then surfaced as ApiError", async () => {
    const { fetch, calls } = stateful([networkError(), () => json({ value: [] })]);
    const client = new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    const exhausted = stateful([networkError()]);
    const failing = new NetworkWatcherClient({ fetch: exhausted.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.networkWatchersListAll(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toContain("Network request failed");
    }
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const { fetch, calls } = stateful([hang()]);
    const client = new NetworkWatcherClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    const error = await client.networkWatchersListAll(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toContain("timed out");
    }
    expect(calls).toHaveLength(1);
  });

  test("a timeout on the first attempt is retried and then succeeds", async () => {
    const { fetch, calls } = stateful([hang(), () => json({ value: [] })]);
    const client = new NetworkWatcherClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.networkWatchersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("a caller abort is not retried", async () => {
    const controller = new AbortController();
    const { fetch, calls } = stateful([hang()]);
    const client = new NetworkWatcherClient({ fetch, timeoutMs: 5_000, baseDelayMs: 1, maxRetries: 3 });
    setTimeout(() => controller.abort(), 10);
    await expect(client.networkWatchersListAll(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });

  test("an already aborted caller signal fails fast", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = stateful([hang()]);
    const client = new NetworkWatcherClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const { fetch } = stateful([() => new Response("{oops", { status: 200 })]);
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw body", async () => {
    const { fetch } = stateful([() => new Response("<html>bad gateway</html>", { status: 500 })]);
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    const error = await client.networkWatchersListAll(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const { fetch, calls } = stateful([() => empty(204)]);
    const client = new NetworkWatcherClient({ fetch });
    await expect(client.connectionMonitorsDelete(SUB, RG, NW, "cm1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("an empty 202 resolves to undefined", async () => {
    const { fetch } = stateful([() => empty(202)]);
    const client = new NetworkWatcherClient({ fetch });
    await expect(client.packetCapturesStop(SUB, RG, NW, "pc1")).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = stateful([() => new Response("", { status: 200 })]);
    const client = new NetworkWatcherClient({ fetch });
    await expect(client.networkWatchersGet(SUB, RG, NW)).resolves.toBeUndefined();
  });

  test("a truncated JSON body is treated as malformed", async () => {
    const { fetch } = stateful([() => new Response('{"value":[', { status: 200 })]);
    const client = new NetworkWatcherClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB)).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: MCP surface under failure", () => {
  test("MCP tool results report the HTTP status of an exhausted 503", async () => {
    const { fetch } = stateful([() => json({ error: { code: "Unavailable" } }, 503)]);
    const server = createMcpServer(new NetworkWatcherClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("network_watchers_list_all", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP delete tools map an empty 204 to a confirmation", async () => {
    const { fetch } = stateful([() => empty(204)]);
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("packet_captures_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });
});
