import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import {
  GATEWAY,
  GATEWAY_PARAMS,
  GATEWAY_PATH,
  SCOPE,
  delay,
  hitCount,
  hitsFor,
  json,
  makeClient,
  resetChaos,
  route,
  stopServer,
} from "./chaos-support";

beforeEach(() => {
  resetChaos();
});

afterAll(() => {
  stopServer();
});

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After backs off before the successful retry", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.1" }) : json(GATEWAY)
    );
    const started = Date.now();
    const result = await makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    const elapsed = Date.now() - started;
    expect(result.name).toBe("vpngw");
    expect(hitCount(GATEWAY_PATH)).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(80);
    expect(elapsed).toBeLessThan(1_500);
  });

  test("every 429 in a burst honours its own Retry-After", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index <= 2 ? json({ message: "slow down" }, 429, { "Retry-After": "0.05" }) : json(GATEWAY)
    );
    const started = Date.now();
    await makeClient({ maxRetries: 2 }).virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    const elapsed = Date.now() - started;
    expect(hitCount(GATEWAY_PATH)).toBe(3);
    expect(elapsed).toBeGreaterThanOrEqual(80);
  });

  test("an unparsable Retry-After falls back to the exponential base delay", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "soon" }) : json(GATEWAY)
    );
    const started = Date.now();
    await makeClient({ baseDelayMs: 5 }).virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(hitCount(GATEWAY_PATH)).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("502 is retried and then succeeds", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "bad gateway" }, 502) : json(GATEWAY)
    );
    await expect(makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(hitCount(GATEWAY_PATH)).toBe(2);
  });

  test("503 is retried and then succeeds", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "unavailable" }, 503) : json(GATEWAY)
    );
    await expect(makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(hitCount(GATEWAY_PATH)).toBe(2);
  });

  test("504 is retried and then succeeds", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "gateway timeout" }, 504) : json(GATEWAY)
    );
    await expect(makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(hitCount(GATEWAY_PATH)).toBe(2);
  });

  test("mixed 429/503/504 storm still converges on the third attempt", async () => {
    const statuses = [429, 503, 504];
    route(GATEWAY_PATH, (_request, index) => {
      const status = statuses[index - 1];
      return status === undefined ? json(GATEWAY) : json({ message: "storm" }, status);
    });
    await expect(
      makeClient({ maxRetries: 3 }).virtualNetworkGatewaysGet(GATEWAY_PARAMS)
    ).resolves.toEqual(GATEWAY);
    expect(hitCount(GATEWAY_PATH)).toBe(4);
  });

  test("exhausted retries surface an ApiError carrying the parsed body", async () => {
    route(GATEWAY_PATH, () => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = makeClient({ maxRetries: 1 });
    const error = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(hitCount(GATEWAY_PATH)).toBe(2);
  });

  test("a 400 is not retried", async () => {
    route(GATEWAY_PATH, () => json({ code: "BadRequest" }, 400));
    await expect(
      makeClient({ maxRetries: 3 }).virtualNetworkGatewaysGet(GATEWAY_PARAMS)
    ).rejects.toThrow("HTTP 400");
    expect(hitCount(GATEWAY_PATH)).toBe(1);
  });

  test("a 404 on a missing gateway is not retried", async () => {
    route(GATEWAY_PATH, () => json({ code: "NotFound" }, 404));
    await expect(makeClient({ maxRetries: 3 }).virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow(
      "HTTP 404"
    );
    expect(hitCount(GATEWAY_PATH)).toBe(1);
  });

  test("the retry loop forwards the api-version on every attempt", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "slow down" }, 429) : json(GATEWAY)
    );
    await makeClient({ apiVersion: "2018-07-01" }).virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    const attempts = hitsFor(GATEWAY_PATH);
    expect(attempts).toHaveLength(2);
    for (const attempt of attempts) {
      expect(attempt.search).toContain("api-version=2018-07-01");
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging route is aborted by the per-attempt timeout", async () => {
    route(GATEWAY_PATH, async () => {
      await delay(400);
      return json(GATEWAY);
    });
    const started = Date.now();
    const error = await makeClient({ timeoutMs: 40, maxRetries: 0 })
      .virtualNetworkGatewaysGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(350);
    expect(hitCount(GATEWAY_PATH)).toBe(1);
  });

  test("a timeout is retried and can succeed on the next attempt", async () => {
    route(GATEWAY_PATH, async (_request, index) => {
      if (index === 1) {
        await delay(300);
      }
      return json(GATEWAY);
    });
    const result = await makeClient({ timeoutMs: 60, maxRetries: 1 }).virtualNetworkGatewaysGet(
      GATEWAY_PARAMS
    );
    expect(result).toEqual(GATEWAY);
    expect(hitCount(GATEWAY_PATH)).toBe(2);
  });

  test("a caller abort is not retried", async () => {
    route(GATEWAY_PATH, async () => {
      await delay(300);
      return json(GATEWAY);
    });
    const controller = new AbortController();
    const pending = makeClient({ maxRetries: 3 }).virtualNetworkGatewaysGet(GATEWAY_PARAMS, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
    expect(hitCount(GATEWAY_PATH)).toBe(1);
  });

  test("an already aborted signal sends nothing", async () => {
    route(GATEWAY_PATH, () => json(GATEWAY));
    const controller = new AbortController();
    controller.abort();
    await expect(
      makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS, { signal: controller.signal })
    ).rejects.toThrow();
    expect(hitCount(GATEWAY_PATH)).toBe(0);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("a malformed JSON error body is kept as raw text on the ApiError", async () => {
    route(GATEWAY_PATH, () => new Response("{broken", { status: 500 }));
    const error = await makeClient({ maxRetries: 0 })
      .virtualNetworkGatewaysGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("{broken");
    }
  });

  test("a malformed JSON success body is returned as raw text", async () => {
    route(GATEWAY_PATH, () => new Response("{\"value\": [1,", { status: 200 }));
    const result = await makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(result as unknown).toBe("{\"value\": [1,");
  });

  test("a BOM prefixed JSON body is still parsed", async () => {
    route(GATEWAY_PATH, () => new Response(`\uFEFF${JSON.stringify(GATEWAY)}`, { status: 200 }));
    const result = await makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(result.name).toBe("vpngw");
  });

  test("an empty 204 delete resolves to undefined", async () => {
    route(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/localNetworkGateways/localgw",
      () => new Response(null, { status: 204 })
    );
    const result = await makeClient().localNetworkGatewaysDelete({
      ...SCOPE,
      localNetworkGatewayName: "localgw",
    });
    expect(result).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    route(GATEWAY_PATH, () => new Response("", { status: 200 }));
    const result = await makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(result).toBeUndefined();
  });

  test("a truncated stream body is surfaced as text, not a crash", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("{\"value\":"));
        controller.close();
      },
    });
    route(GATEWAY_PATH, () => new Response(stream, { status: 200 }));
    const result = await makeClient().virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(result as unknown).toBe("{\"value\":");
  });
});
