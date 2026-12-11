import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type Registry } from "../src/client";
import { hang, json, serveChaos, truncatedStream, type ChaosServer } from "./mock-server";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REG = "myRegistry";
const BASE = { subscriptionId: SUB, resourceGroupName: RG, registryName: REG };

const REGISTRY: Registry = { location: "westus", name: REG, sku: { name: "Standard" } };

const running: ChaosServer[] = [];

const start = (respond: Parameters<typeof serveChaos>[0]): ChaosServer => {
  const server = serveChaos(respond);
  running.push(server);
  return server;
};

const clientFor = (server: ChaosServer, options: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}) =>
  new OrchidClient({
    baseUrl: server.url,
    fetch: globalThis.fetch,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: options.timeoutMs ?? 5_000,
  });

const failure = async (promise: Promise<unknown>): Promise<unknown> => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the request to fail");
};

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After and then succeeds", async () => {
    const server = start((_request, state) =>
      state.hits === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.05" }) : json(REGISTRY)
    );
    const started = Date.now();
    const result = await clientFor(server).registriesGet(BASE);
    expect(result).toEqual(REGISTRY);
    expect(server.state.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    const server = start(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const client = clientFor(server, { maxRetries: 2 });
    const error = await failure(client.registriesGet(BASE));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(server.state.hits).toBe(3);
  });

  test("falls back to exponential backoff when Retry-After is not a number", async () => {
    const server = start((_request, state) =>
      state.hits === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "later" }) : json(REGISTRY)
    );
    const result = await clientFor(server, { baseDelayMs: 2 }).registriesGet(BASE);
    expect(result).toEqual(REGISTRY);
    expect(server.state.hits).toBe(2);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    const server = start((_request, state) =>
      state.hits === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "999999" }) : json(REGISTRY)
    );
    const started = Date.now();
    const result = await clientFor(server).registriesGet(BASE);
    const elapsed = Date.now() - started;
    expect(result).toEqual(REGISTRY);
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(5_000);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const server = start((_request, state) => (state.hits === 1 ? json({ message: "outage" }, status) : json(REGISTRY)));
      const result = await clientFor(server).registriesGet(BASE);
      expect(result).toEqual(REGISTRY);
      expect(server.state.hits).toBe(2);
    });
  }

  test("rides out a 503 -> 429 -> 502 -> success storm", async () => {
    const sequence = [503, 429, 502];
    const server = start((_request, state) => {
      const status = sequence[state.hits - 1];
      return status === undefined ? json(REGISTRY) : json({ message: `outage ${status}` }, status);
    });
    const result = await clientFor(server, { maxRetries: 3 }).registriesGet(BASE);
    expect(result).toEqual(REGISTRY);
    expect(server.state.hits).toBe(4);
  });

  test("does not retry a non-retryable 500", async () => {
    const server = start(() => json({ message: "boom" }, 500));
    const error = await failure(clientFor(server).registriesGet(BASE));
    expect(error instanceof ApiError).toBe(true);
    expect(server.state.hits).toBe(1);
  });

  test("keeps the request path and body stable across retries", async () => {
    const server = start((_request, state) =>
      state.hits < 3 ? json({ message: "outage" }, 503) : json(REGISTRY, 200)
    );
    await clientFor(server).registriesUpdate({ ...BASE, body: { tags: { env: "chaos" } } });
    expect(server.state.hits).toBe(3);
    expect(new Set(server.state.paths).size).toBe(1);
    expect(new Set(server.state.methods)).toEqual(new Set(["PATCH"]));
    expect(new Set(server.state.bodies)).toEqual(new Set(['{"tags":{"env":"chaos"}}']));
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after the configured timeout", async () => {
    const server = start(() => hang());
    const client = clientFor(server, { timeoutMs: 40, maxRetries: 0 });
    const error = await failure(client.registriesGet(BASE));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("aborts on the caller signal while the server hangs", async () => {
    const server = start(() => hang());
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 0 });
    const pending = client.registriesGet(BASE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await failure(pending);
    expect(error instanceof Error).toBe(true);
  });

  test("a caller abort does not leak into a later request", async () => {
    const server = start((_request, state) => (state.hits === 1 ? hang() : json(REGISTRY)));
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 0 });
    const pending = client.registriesGet(BASE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await failure(pending);
    const result = await client.registriesGet(BASE);
    expect(result).toEqual(REGISTRY);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = start(() => new Response("{not-json", { status: 200 }));
    const error = await failure(clientFor(server).operationsList());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("rejects a truncated streamed JSON body", async () => {
    const server = start(() => truncatedStream(['{"value":[', '{"name":"half"']));
    const error = await failure(clientFor(server).operationsList());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("keeps a non-JSON error body as text", async () => {
    const server = start(() => new Response("upstream exploded", { status: 500 }));
    const error = await failure(clientFor(server, { maxRetries: 0 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("tolerates an empty 204 on delete", async () => {
    const server = start(() => new Response(null, { status: 204 }));
    const result = await clientFor(server).registriesDelete(BASE);
    expect(result).toBeUndefined();
    expect(server.state.methods).toEqual(["DELETE"]);
  });

  test("tolerates an empty 200 body", async () => {
    const server = start(() => new Response("", { status: 200 }));
    const result = await clientFor(server).operationsList();
    expect(result).toBeUndefined();
  });

  test("parses a chunked JSON body split over many chunks", async () => {
    const server = start(() => truncatedStream(['{"value":', '[{"name":', '"chunked"}]', "}"]));
    const result = await clientFor(server).operationsList();
    expect(result).toEqual({ value: [{ name: "chunked" }] });
  });
});

describe("chaos: concurrency", () => {
  test("six concurrent calls each survive a burst of 429s", async () => {
    const server = start((_request, state) =>
      state.hits <= 6 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(REGISTRY)
    );
    const client = clientFor(server, { maxRetries: 1 });
    const results = await Promise.all(Array.from({ length: 6 }, () => client.registriesGet(BASE)));
    expect(results).toHaveLength(6);
    expect(results.every((entry) => entry.name === REG)).toBe(true);
    expect(server.state.hits).toBe(12);
  });

  test("concurrent failures stay isolated per call", async () => {
    const server = start((request) =>
      new URL(request.url).searchParams.get("api-version") === "2019-05-01"
        ? json({ message: "bad" }, 400)
        : json({ message: "gateway" }, 502)
    );
    const client = clientFor(server, { maxRetries: 0 });
    const results = await Promise.all([
      failure(client.registriesGet(BASE)),
      failure(client.registriesGet({ ...BASE, apiVersion: "2025-01-01" })),
      failure(client.registriesGet(BASE)),
    ]);
    const statuses = results.map((error) => (error instanceof ApiError ? error.status : 0));
    expect(statuses).toEqual([400, 502, 400]);
  });

  test("each request gets its own abort signal", async () => {
    const seen: AbortSignal[] = [];
    const server = start((request) => {
      return json({ path: new URL(request.url).pathname });
    });
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: async (input, init) => {
        if (init?.signal) {
          seen.push(init.signal);
        }
        return globalThis.fetch(input, init);
      },
      maxRetries: 0,
    });
    await Promise.all(Array.from({ length: 4 }, () => client.registriesGet(BASE)));
    expect(seen).toHaveLength(4);
    expect(new Set(seen).size).toBe(4);
    expect(seen.every((signal) => signal.aborted === false)).toBe(true);
  });
});
