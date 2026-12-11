import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, VirtualNetworkGatewayClient, createClient, type FetchLike } from "../src/client";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  at: number;
}

function scriptedFetch(
  handler: (call: number, init: RequestInit | undefined) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body, at: Date.now() });
    return handler(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ok = (): Response => json({ value: [{ name: GW }] });
const status = (code: number, headers: Record<string, string> = {}): (() => Response) => () =>
  json({ message: `status ${code}` }, code, headers);

/** A real HTTP server whose response changes on every request it receives. */
function statefulServer(steps: readonly (() => Response)[]) {
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    fetch: () => {
      const step = steps[Math.min(hits, steps.length - 1)];
      hits += 1;
      return step ? step() : new Response(null, { status: 500 });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits: (): number => hits,
    stop: (): void => {
      server.stop(true);
    },
  };
}

describe("chaos: transient HTTP failures against a stateful mock server", () => {
  const flaky = statefulServer([status(429, { "Retry-After": "1" }), status(502), status(503), status(504), ok]);
  afterAll(() => {
    flaky.stop();
  });

  test("walks 429, 502, 503 and 504 before succeeding on the same endpoint", async () => {
    const client = new VirtualNetworkGatewayClient({
      baseUrl: flaky.baseUrl,
      fetch: globalThis.fetch,
      maxRetries: 4,
      baseDelayMs: 1,
    });
    const started = Date.now();
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    const elapsed = Date.now() - started;
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ value: [{ name: GW }] });
    expect(flaky.hits()).toBe(5);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("a stateful server keeps per-request state across independent calls", async () => {
    const counter = statefulServer([status(503), ok, ok]);
    try {
      const client = createClient({
        baseUrl: counter.baseUrl,
        fetch: globalThis.fetch,
        maxRetries: 1,
        baseDelayMs: 1,
      });
      const first = await client.listConnections(SUB, RG);
      expect(first.status).toBe(200);
      expect(counter.hits()).toBe(2);
      const second = await client.listLocalNetworkGateways(SUB, RG);
      expect(second.status).toBe(200);
      expect(counter.hits()).toBe(3);
    } finally {
      counter.stop();
    }
  });
});

describe("chaos: retry policy", () => {
  test("retries 502 then succeeds", async () => {
    const { fetch, calls } = scriptedFetch((call) => (call === 1 ? json({ m: "bad gateway" }, 502) : ok()));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then succeeds", async () => {
    const { fetch, calls } = scriptedFetch((call) => (call === 1 ? json({ m: "unavailable" }, 503) : ok()));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    expect((await client.listLocalNetworkGateways(SUB, RG)).status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 504 then succeeds", async () => {
    const { fetch, calls } = scriptedFetch((call) => (call === 1 ? json({ m: "timeout" }, 504) : ok()));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    expect((await client.listConnections(SUB, RG)).status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("gives up on a persistent 503 and reports status and body", async () => {
    const { fetch, calls } = scriptedFetch(() => json({ message: "still down" }, 503));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listVirtualNetworkGateways(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "still down" });
    }
    expect(calls).toHaveLength(3);
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = scriptedFetch(() => json({ message: "missing" }, 404));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getVirtualNetworkGateway(SUB, RG, GW)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const when = new Date(Date.now() + 2_000).toUTCString();
    const { fetch, calls } = scriptedFetch((call) =>
      call === 1 ? json({ m: "slow" }, 429, { "Retry-After": when }) : ok()
    );
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await client.listVirtualNetworkGateways(SUB, RG);
    expect(calls).toHaveLength(2);
    const gap = (calls[1]?.at ?? 0) - (calls[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(400);
  });

  test("applies growing backoff between attempts", async () => {
    const { fetch, calls } = scriptedFetch(() => {
      throw new Error("socket hang up");
    });
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 2, baseDelayMs: 40 });
    await expect(client.listConnections(SUB, RG)).rejects.toThrow("socket hang up");
    expect(calls).toHaveLength(3);
    const first = (calls[1]?.at ?? 0) - (calls[0]?.at ?? 0);
    const second = (calls[2]?.at ?? 0) - (calls[1]?.at ?? 0);
    expect(first).toBeGreaterThanOrEqual(30);
    expect(second).toBeGreaterThanOrEqual(70);
  });
});

describe("chaos: response edge cases", () => {
  test("returns undefined data for an empty 204 response", async () => {
    const { fetch } = scriptedFetch(() => new Response(null, { status: 204 }));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const result = await client.deleteVirtualNetworkGateway(SUB, RG, GW);
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
  });

  test("exposes Location and Retry-After on an empty 202 response", async () => {
    const { fetch } = scriptedFetch(
      () => new Response(null, { status: 202, headers: { Location: "/op/42", "Retry-After": "7" } })
    );
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const result = await client.resetVirtualNetworkGateway(SUB, RG, GW);
    expect(result.status).toBe(202);
    expect(result.data).toBeUndefined();
    expect(result.location).toBe("/op/42");
    expect(result.retryAfter).toBe("7");
  });

  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = scriptedFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const error = await client.listVirtualNetworkGateways(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps the raw text body when an error response is not JSON", async () => {
    const { fetch } = scriptedFetch(() => new Response("<html>boom</html>", { status: 500 }));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const error = await client.listConnections(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("times out a hanging request through AbortController", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")), { once: true });
      });
    const client = new VirtualNetworkGatewayClient({ fetch: hanging, timeoutMs: 20, maxRetries: 0 });
    await expect(client.listVirtualNetworkGateways(SUB, RG)).rejects.toThrow("aborted by timeout");
  });

  test("a caller abort stops retries immediately", async () => {
    const controller = new AbortController();
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")), { once: true });
        controller.abort();
      });
    };
    const client = new VirtualNetworkGatewayClient({
      fetch: fetchImpl,
      maxRetries: 5,
      baseDelayMs: 1,
      timeoutMs: 5_000,
    });
    await expect(
      client.listVirtualNetworkGateways(SUB, RG, { signal: controller.signal })
    ).rejects.toThrow("Request aborted by caller");
    expect(attempts).toBe(1);
  });

  test("retries a transport failure then succeeds", async () => {
    const { fetch, calls } = scriptedFetch((call) => {
      if (call === 1) {
        throw new Error("ECONNRESET");
      }
      return ok();
    });
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("surfaces the transport failure once retries are exhausted", async () => {
    const { fetch, calls } = scriptedFetch(() => {
      throw new Error("ECONNREFUSED");
    });
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listConnections(SUB, RG)).rejects.toThrow("ECONNREFUSED");
    expect(calls).toHaveLength(2);
  });

  test("chaos does not corrupt request construction for body and query operations", async () => {
    const { fetch, calls } = scriptedFetch((call) =>
      call === 1 ? json({ m: "slow" }, 429, { "Retry-After": "1" }) : json({ keyLength: 128 })
    );
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.resetConnectionSharedKey(SUB, RG, CONN, { keyLength: 128 });
    expect(result.data).toEqual({ keyLength: 128 });
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.method).toBe("POST");
      expect(new URL(call.url).pathname.endsWith(`/connections/${CONN}/sharedkey/reset`)).toBe(true);
      expect(call.body).toBe('{"keyLength":128}');
    }
  });
});
