import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ExpressRouteCircuit, type ExpressRouteCircuitListResult } from "../src/client";
import { hang } from "./hang";
import { empty, json, mockFetch, rejection, since, text, truncated } from "./mock";

const CIRCUIT: ExpressRouteCircuit = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/c1",
  location: "westus",
  name: "c1",
  properties: { circuitProvisioningState: "Enabled", provisioningState: "Succeeded" },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
  type: "Microsoft.Network/expressRouteCircuits",
};

const LIST: ExpressRouteCircuitListResult = { value: [CIRCUIT] };
const BASE = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "c1" };

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("numeric Retry-After is honoured before the retry succeeds", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const mark = performance.now();
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
    expect(since(mark)).toBeGreaterThanOrEqual(900);
  });

  test("exponential backoff grows when Retry-After is absent", async () => {
    const stamps: number[] = [];
    const { fetch } = mockFetch(() => {
      stamps.push(performance.now());
      return json({ message: "throttled" }, 429);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 20, maxRetries: 2 });
    const error = await rejection(client.expressRouteCircuitsGet(BASE));
    expect(error instanceof ApiError).toBe(true);
    expect(stamps).toHaveLength(3);
    const firstGap = (stamps[1] ?? 0) - (stamps[0] ?? 0);
    const secondGap = (stamps[2] ?? 0) - (stamps[1] ?? 0);
    expect(firstGap).toBeGreaterThanOrEqual(15);
    expect(secondGap).toBeGreaterThanOrEqual(firstGap);
  });

  test("HTTP-date Retry-After is bounded and still retried", async () => {
    const retryAt = new Date(Date.now() - 1000).toUTCString();
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "later" }, 429, { "Retry-After": retryAt }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsList({ subscriptionId: "s", resourceGroupName: "rg" })).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("a malformed Retry-After falls back to the configured delay", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "soon-ish" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 5, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502 then 503 then success is retried to completion", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call === 1) return json({ message: "bad gateway" }, 502);
      if (call === 2) return json({ message: "unavailable" }, 503);
      return json(CIRCUIT);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout keeps retrying until the budget is exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "gateway timeout" }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await rejection(client.expressRouteCircuitsGet(BASE));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });

  test("500 is not retried because it is not in the transient set", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "server error" }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await rejection(client.expressRouteCircuitsGet(BASE));
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("a transient outage that heals on the last attempt still resolves", async () => {
    const { fetch, calls } = mockFetch((call) => (call < 3 ? json({ message: "down" }, 503) : json(LIST)));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsList({ subscriptionId: "s", resourceGroupName: "rg" })).resolves.toEqual(LIST);
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout surfaces a timeout error", async () => {
    const { fetch, calls } = mockFetch((_call, _url, init) => hang(init));
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    const error = await rejection(client.expressRouteCircuitsGet(BASE));
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("timed out after 20ms");
    expect(calls).toHaveLength(1);
  });

  test("a timeout is retried when the retry budget allows it", async () => {
    const { fetch, calls } = mockFetch((call, _url, init) => (call === 1 ? hang(init) : json(CIRCUIT)));
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });

  test("caller abort is not retried and is reported as an abort", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch((_call, _url, init) => {
      controller.abort();
      return hang(init);
    });
    const client = new OrchidClient({ fetch, timeoutMs: 5000, maxRetries: 3 });
    const error = await rejection(client.expressRouteCircuitsGet(BASE, { signal: controller.signal }));
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("aborted");
    expect(calls).toHaveLength(1);
  });

  test("an already-aborted signal never reaches the transport", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitsGet(BASE, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 2xx response is rejected, never retried", async () => {
    const { fetch, calls } = mockFetch(() => text("{not-json", 200));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow("Malformed JSON response");
    expect(calls).toHaveLength(1);
  });

  test("malformed JSON on an error response keeps the raw body", async () => {
    const { fetch } = mockFetch(() => text("<html>bad gateway</html>", 400));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.expressRouteCircuitsListAll({ subscriptionId: "s" }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitPeeringsDelete({ ...BASE, peeringName: "p1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body also resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitsGetStats(BASE)).resolves.toBeUndefined();
  });

  test("a truncated stream chunk is surfaced as an error", async () => {
    const { fetch } = mockFetch(() => truncated('{"value":['));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.expressRouteCircuitsListAll({ subscriptionId: "s" }));
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message.length).toBeGreaterThan(0);
  });

  test("an unexpected 201 with no body is treated as success", async () => {
    const { fetch } = mockFetch(() => empty(201));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitsCreateOrUpdate(BASE, CIRCUIT)).resolves.toBeUndefined();
  });
});
