import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import {
  CIRCUIT,
  CIRCUIT_PARAMS,
  PEERING_PARAMS,
  empty,
  hangingFetch,
  json,
  mockServer,
  raw,
  truncatedStream,
} from "./chaos-mock";

function statusError(status: number, message: string, headers: Record<string, string> = {}) {
  return json({ code: status, message }, status, headers);
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 that carries Retry-After and then succeeds", async () => {
    const server = mockServer((_url, _init, call) =>
      call === 1 ? statusError(429, "slow down", { "Retry-After": "0.05" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("survives a burst of 429s that eventually clears", async () => {
    const server = mockServer((_url, _init, call) =>
      call <= 3 ? statusError(429, "throttled", { "Retry-After": "0" }) : json({ value: [CIRCUIT] })
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 4 });
    const result = await client.expressRouteCircuitsListAll({ subscriptionId: "sub1" });
    expect(result.value).toHaveLength(1);
    expect(server.calls).toHaveLength(4);
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    const server = mockServer((_url, _init, call) =>
      call === 1
        ? statusError(429, "throttled", { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 5, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces the final 429 as an ApiError with the parsed body", async () => {
    const server = mockServer(() => statusError(429, "still throttled", { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteCircuitsGet(CIRCUIT_PARAMS)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429, message: "still throttled" });
    }
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries 502 once and then succeeds", async () => {
    const server = mockServer((_url, _init, call) =>
      call === 1 ? statusError(502, "bad gateway") : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
  });

  test("retries 503 once and then succeeds", async () => {
    const server = mockServer((_url, _init, call) =>
      call === 1 ? statusError(503, "unavailable") : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
  });

  test("retries 504 once and then succeeds", async () => {
    const server = mockServer((_url, _init, call) =>
      call === 1 ? statusError(504, "gateway timeout") : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
  });

  test("rides out a rolling outage across mixed retryable statuses", async () => {
    const sequence = [502, 503, 504, 429];
    const server = mockServer((_url, _init, call) => {
      const status = sequence[call - 1];
      return status === undefined ? json(CIRCUIT) : statusError(status, "outage");
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 4 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(5);
  });

  test("attempts exactly maxRetries + 1 times before giving up on 503", async () => {
    const server = mockServer(() => statusError(503, "down"));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 503");
    expect(server.calls).toHaveLength(4);
  });

  test("does not retry a non-retryable 400", async () => {
    const server = mockServer(() => statusError(400, "bad request"));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 400");
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts via AbortController", () => {
  test("aborts a hanging request once the per-attempt timeout elapses", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 20, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("aborted");
  });

  test("retries after a timeout and then succeeds", async () => {
    const server = mockServer((_url, init, call) => {
      if (call > 1) {
        return json(CIRCUIT);
      }
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), {
          once: true,
        });
      });
    });
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 20, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
  });

  test("a hanging server never blocks forever when the timeout is small", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 1 });
    const started = Date.now();
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "sub1" })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("rejects an already-aborted caller signal without touching the network", async () => {
    const server = mockServer(() => json(CIRCUIT));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2 });
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and truncated payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = mockServer(() => raw('{"value": ['));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "sub1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("keeps a truncated error body bounded and readable", async () => {
    const server = mockServer(() => raw("<html>gateway exploded", 500));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client
      .expressRouteCircuitsGet(CIRCUIT_PARAMS)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(String(error.body)).toContain("gateway exploded");
    }
  });

  test("retries a truncated response stream and then succeeds", async () => {
    const server = mockServer((_url, _init, call) =>
      call === 1 ? truncatedStream() : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(server.calls).toHaveLength(2);
  });

  test("retries a network failure and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl = async (): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed");
      }
      return json(CIRCUIT);
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(attempts).toBe(2);
  });
});

describe("chaos: empty bodies", () => {
  test("a 204 on GET resolves to undefined", async () => {
    const server = mockServer(() => empty(204));
    const client = new OrchidClient({ fetch: server.fetch });
    const result: unknown = await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    expect(result).toBeUndefined();
  });

  test("a 204 on POST arp table resolves to undefined", async () => {
    const server = mockServer(() => empty(204));
    const client = new OrchidClient({ fetch: server.fetch });
    const result: unknown = await client.expressRouteCircuitsListArpTable({
      ...PEERING_PARAMS,
      devicePath: "device0",
    });
    expect(result).toBeUndefined();
    expect(server.calls[0]?.method).toBe("POST");
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const server = mockServer(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    const result: unknown = await client.expressRouteCircuitsGetStats(CIRCUIT_PARAMS);
    expect(result).toBeUndefined();
  });
});
