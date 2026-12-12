import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type CircuitParams, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Stateful chaos suite: the mock answers differently on every call so the
 * retry, backoff, timeout, abort, payload and token-refresh paths are all
 * exercised against a server that misbehaves the way real ones do.
 */

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "rg1";
const CIRCUIT_NAME = "circuitName";
const PEERING_NAME = "AzurePrivatePeering";
const CIRCUIT: CircuitParams = { resourceGroupName: RG, circuitName: CIRCUIT_NAME };
const PEERING = { ...CIRCUIT, peeringName: PEERING_NAME, devicePath: "primary" };

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recordingFetch(
  behavior: (call: number, init: RequestInit | undefined) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return behavior(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Resolves only if the request is aborted: a stalled gateway. */
function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    const fail = (): void => reject(new Error("socket hang up"));
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("chaos: 429 rate limiting", () => {
  test("backs off through two 429s honouring Retry-After, then succeeds", async () => {
    const mock = recordingFetch((call) =>
      call < 3 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ name: CIRCUIT_NAME })
    );
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 3,
    });
    const circuit = await client.getExpressRouteCircuit(CIRCUIT);
    expect(circuit.name).toBe(CIRCUIT_NAME);
    expect(mock.calls).toHaveLength(3);
  });

  test("caps a hostile Retry-After instead of parking the request", async () => {
    const mock = recordingFetch((call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "86400" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 1 });
    const started = performance.now();
    await client.listAllExpressRouteCircuits();
    const elapsed = performance.now() - started;
    expect(mock.calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(4_000);
  });

  test("honours an HTTP-date Retry-After", async () => {
    const mock = recordingFetch((call) =>
      call === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": new Date(Date.now() + 20).toUTCString() })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 1 });
    await expect(client.listAllExpressRouteCircuits()).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces the last 429 payload once retries are exhausted", async () => {
    const mock = recordingFetch(() => json({ code: "TooManyRequests", retry: 9 }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllExpressRouteCircuits().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", retry: 9 });
    }
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries each transient gateway status and recovers", async () => {
    const statuses = [502, 503, 504];
    const mock = recordingFetch((call) =>
      call <= statuses.length
        ? json({ code: `E${call}` }, statuses[call - 1] ?? 503)
        : json({ value: [{ name: CIRCUIT_NAME }] })
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listAllExpressRouteCircuits();
    expect(result.value?.[0]?.name).toBe(CIRCUIT_NAME);
    expect(mock.calls).toHaveLength(4);
  });

  test("never replays a POST diagnostic, even on a 503", async () => {
    const mock = recordingFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listExpressRouteCircuitArpTable(PEERING).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("does not retry a 400 client error", async () => {
    const mock = recordingFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getExpressRouteCircuit(CIRCUIT)).rejects.toThrow("HTTP 400");
    expect(mock.calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("aborts a stalled request after timeoutMs and reports a timeout", async () => {
    const mock = recordingFetch((_call, init) => hang(init));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, timeoutMs: 25, maxRetries: 0 });
    const started = performance.now();
    const error = await client.listAllExpressRouteCircuits().catch((err: unknown) => err);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(messageOf(error)).toContain("timed out");
    expect(mock.calls).toHaveLength(1);
  });

  test("retries a timeout and succeeds on the next attempt", async () => {
    const mock = recordingFetch((call, init) => (call === 1 ? hang(init) : json({ value: [] })));
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      timeoutMs: 20,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.listAllExpressRouteCircuits()).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("a caller abort short-circuits the retry loop", async () => {
    const controller = new AbortController();
    const mock = recordingFetch((_call, init) => {
      controller.abort();
      return hang(init);
    });
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 3,
      baseDelayMs: 1,
    });
    const error = await client
      .listAllExpressRouteCircuits({ signal: controller.signal })
      .catch((err: unknown) => err);
    expect(messageOf(error).toLowerCase()).toContain("abort");
    expect(mock.calls).toHaveLength(1);
  });

  test("an already-aborted signal performs no request at all", async () => {
    const mock = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    const error = await client
      .listAllExpressRouteCircuits({ signal: AbortSignal.abort() })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: malformed, empty and unusual payloads", () => {
  test("rejects malformed JSON on a 2xx", async () => {
    const mock = recordingFetch(() => new Response('{"value": [', { status: 200 }));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    await expect(client.listAllExpressRouteCircuits()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text of a malformed error body", async () => {
    const mock = recordingFetch(() => new Response("<html>gateway error</html>", { status: 500 }));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.listAllExpressRouteCircuits().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway error</html>");
    }
  });

  test("resolves an empty 204 from a DELETE", async () => {
    const mock = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    await expect(client.deleteExpressRouteCircuit(CIRCUIT)).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("resolves an empty 204 from a GET as undefined", async () => {
    const mock = recordingFetch(() => new Response("", { status: 204 }));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    await expect(client.getExpressRouteCircuitStats(CIRCUIT)).resolves.toBeUndefined();
  });

  test("accepts a 202 long-running response as success", async () => {
    const mock = recordingFetch(() => json({ provisioningState: "InProgress" }, 202));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2 });
    const result = await client.createOrUpdateExpressRouteCircuit(CIRCUIT, { location: "westus" });
    expect(result.properties?.provisioningState).toBeUndefined();
    expect(mock.calls).toHaveLength(1);
  });
});

describe("chaos: single-flight OAuth refresh races", () => {
  test("ten concurrent requests share one slow refresh", async () => {
    const mock = recordingFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        const mine = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${mine}`;
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => client.listAllExpressRouteCircuits()));
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(10);
    expect(new Set(mock.calls.map((call) => call.headers.get("Authorization")))).toEqual(
      new Set(["Bearer token-1"])
    );
  });

  test("a failed refresh is shared by the racers and retried by the next call", async () => {
    const mock = recordingFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          await new Promise((resolve) => setTimeout(resolve, 5));
          throw new Error("identity endpoint unavailable");
        }
        return `token-${refreshes}`;
      },
    });
    const racers = await Promise.all(
      [1, 2, 3].map(() => client.listAllExpressRouteCircuits().catch((err: unknown) => messageOf(err)))
    );
    expect(refreshes).toBe(1);
    expect(racers).toEqual([
      "identity endpoint unavailable",
      "identity endpoint unavailable",
      "identity endpoint unavailable",
    ]);
    expect(mock.calls).toHaveLength(0);

    await client.listAllExpressRouteCircuits();
    expect(refreshes).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("MCP tool calls share the refresh too", async () => {
    const mock = recordingFetch(() => json({ value: [] }));
    let refreshes = 0;
    const server = createMcpServer(
      new OrchidClient({
        fetch: mock.fetch,
        subscriptionId: SUB_ID,
        accessToken: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return `token-${refreshes}`;
        },
      })
    );
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => server.callTool("express_route_circuits_list_all", { subscriptionId: SUB_ID }))
    );
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(4);
  });
});
