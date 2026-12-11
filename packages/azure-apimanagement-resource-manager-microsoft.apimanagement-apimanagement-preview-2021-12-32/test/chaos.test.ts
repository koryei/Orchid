import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { GATEWAY_PARAMS, GATEWAY_PATH, GATEWAYS, SERVICE_PARAMS, SERVICE_PATH } from "./fixtures";
import { ChaosServer, azureError, hang, networkError, noContent, ok, raw, status } from "./chaos";

function clientFor(
  server: ChaosServer,
  overrides: {
    maxRetries?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    timeoutMs?: number;
    waits?: number[];
  } = {}
): OrchidClient {
  const waits = overrides.waits ?? [];
  return new OrchidClient({
    fetch: server.fetch,
    maxRetries: overrides.maxRetries ?? 2,
    baseDelayMs: overrides.baseDelayMs ?? 50,
    maxDelayMs: overrides.maxDelayMs ?? 2_000,
    timeoutMs: overrides.timeoutMs ?? 1_000,
    sleep: async (ms: number) => {
      waits.push(ms);
    },
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After seconds backs off for exactly that long, then succeeds", async () => {
    const waits: number[] = [];
    const server = new ChaosServer((call) =>
      call === 1
        ? status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "1" })
        : ok(GATEWAYS)
    );
    const client = clientFor(server, { waits });
    await expect(client.gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(server.count).toBe(2);
    expect(waits).toEqual([1000]);
    expect(server.calls[1]?.url.pathname).toBe(`${SERVICE_PATH}/gateways`);
  });

  test("429 Retry-After is capped by maxDelayMs to protect the caller", async () => {
    const waits: number[] = [];
    const server = new ChaosServer((call) =>
      call === 1 ? status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "120" }) : ok(GATEWAYS)
    );
    const client = clientFor(server, { waits, maxDelayMs: 500 });
    await client.gatewayListByService(SERVICE_PARAMS);
    expect(waits).toEqual([500]);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const waits: number[] = [];
    const server = new ChaosServer((call) =>
      call <= 2 ? status(429, { error: { code: "TooManyRequests" } }) : ok(GATEWAYS)
    );
    const client = clientFor(server, { waits, baseDelayMs: 25 });
    await client.gatewayListByService(SERVICE_PARAMS);
    expect(waits).toEqual([25, 50]);
    expect(server.count).toBe(3);
  });

  test("429 Retry-After expressed as an HTTP date is honoured", async () => {
    const waits: number[] = [];
    const future = new Date(Date.now() + 5_000).toUTCString();
    const server = new ChaosServer((call) =>
      call === 1 ? status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": future }) : ok(GATEWAYS)
    );
    const client = clientFor(server, { waits, maxDelayMs: 10_000 });
    await client.gatewayListByService(SERVICE_PARAMS);
    expect(waits).toHaveLength(1);
    expect(waits[0] ?? 0).toBeGreaterThan(0);
    expect(waits[0] ?? 0).toBeLessThanOrEqual(10_000);
  });
});

describe("chaos: transient outages", () => {
  test("502 Bad Gateway is retried and then succeeds", async () => {
    const server = new ChaosServer((call) => (call === 1 ? status(502, { error: { code: "BadGateway" } }) : ok(GATEWAYS)));
    await expect(clientFor(server).gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(server.count).toBe(2);
  });

  test("503 Service Unavailable is retried twice before succeeding", async () => {
    const server = new ChaosServer((call) =>
      call <= 2 ? status(503, { error: { code: "ServiceUnavailable" } }) : ok(GATEWAYS)
    );
    await expect(clientFor(server).gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(server.count).toBe(3);
  });

  test("504 Gateway Timeout surfaces ApiError after retries are exhausted", async () => {
    const server = new ChaosServer(() => status(504, { error: { code: "GatewayTimeout" } }));
    const error = await clientFor(server, { maxRetries: 1 })
      .gatewayGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.retryable).toBe(true);
      expect(error.body).toEqual({ error: { code: "GatewayTimeout" } });
    }
    expect(server.count).toBe(2);
  });

  test("ApiError exposes the parsed Retry-After budget", async () => {
    const server = new ChaosServer(() => status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "3" }));
    const error = await clientFor(server, { maxRetries: 0 })
      .gatewayGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.retryAfterMs).toBe(3000);
      expect(error.retryable).toBe(true);
    }
  });

  test("500 Internal Server Error is not retried", async () => {
    const server = new ChaosServer(() => status(500, { error: { code: "InternalServerError" } }));
    await expect(clientFor(server, { maxRetries: 3 }).gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("HTTP 500");
    expect(server.count).toBe(1);
  });

  test("network failures are retried before the request is abandoned", async () => {
    const server = new ChaosServer((call) => (call === 1 ? networkError("ECONNRESET") : ok(GATEWAYS)));
    await expect(clientFor(server).gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(server.count).toBe(2);
  });

  test("400 Bad Request fails fast with the parsed error envelope", async () => {
    const server = new ChaosServer(() => ({
      kind: "response",
      response: azureError("BadRequest", "invalid gateway id", 400),
    }));
    const error = await clientFor(server, { maxRetries: 3 })
      .gatewayGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.retryable).toBe(false);
    }
    expect(server.count).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server trips the per-attempt AbortController timeout", async () => {
    const server = new ChaosServer(() => hang());
    await expect(
      clientFor(server, { timeoutMs: 10, maxRetries: 0 }).gatewayListByService(SERVICE_PARAMS)
    ).rejects.toThrow("aborted");
    expect(server.count).toBe(1);
  });

  test("timeouts consume the retry budget before failing", async () => {
    const server = new ChaosServer(() => hang());
    await expect(
      clientFor(server, { timeoutMs: 10, maxRetries: 1 }).gatewayListByService(SERVICE_PARAMS)
    ).rejects.toThrow("aborted");
    expect(server.count).toBe(2);
  });

  test("an already-aborted caller signal never reaches the network", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const controller = new AbortController();
    controller.abort();
    await expect(
      clientFor(server).gatewayListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(server.count).toBe(0);
  });

  test("aborting mid-flight cancels a hanging request", async () => {
    const server = new ChaosServer(() => hang());
    const controller = new AbortController();
    const pending = clientFor(server, { timeoutMs: 5_000, maxRetries: 0 }).gatewayListByService(
      SERVICE_PARAMS,
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("aborted");
    expect(server.count).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected as ApiError", async () => {
    const server = new ChaosServer(() => raw("{not-json", 200));
    const error = await clientFor(server, { maxRetries: 0 })
      .gatewayListByService(SERVICE_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error response is surfaced as text", async () => {
    const server = new ChaosServer(() => raw("<html>gateway exploded</html>", 503));
    const error = await clientFor(server, { maxRetries: 0 })
      .gatewayGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<html>gateway exploded</html>");
    }
  });

  test("204 No Content resolves to undefined for a DELETE", async () => {
    const server = new ChaosServer(() => noContent());
    await expect(clientFor(server).gatewayDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
    expect(server.calls[0]?.url.pathname).toBe(GATEWAY_PATH);
  });

  test("204 No Content resolves to undefined for a POST action", async () => {
    const server = new ChaosServer(() => noContent());
    await expect(
      clientFor(server).gatewayRegenerateKey(GATEWAY_PARAMS, { keyType: "primary" })
    ).resolves.toBeUndefined();
    expect(server.calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/regenerateKey`);
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const server = new ChaosServer(() => ({ kind: "response", response: new Response("", { status: 200 }) }));
    await expect(clientFor(server).gatewayGet(GATEWAY_PARAMS)).resolves.toBeUndefined();
  });

  test("HEAD without an ETag header resolves to an empty tag result", async () => {
    const server = new ChaosServer(() => ({ kind: "response", response: new Response(null, { status: 200 }) }));
    await expect(clientFor(server).gatewayGetEntityTag(GATEWAY_PARAMS)).resolves.toEqual({});
  });

  test("HEAD with 204 No Content resolves to an empty tag result", async () => {
    const server = new ChaosServer(() => noContent());
    await expect(clientFor(server).gatewayApiGetEntityTag({ ...GATEWAY_PARAMS, apiId: "api-1" })).resolves.toEqual({});
  });

  test("stateful script drives 429 then 503 then success in one call", async () => {
    const server = new ChaosServer((call) => {
      if (call === 1) {
        return status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "0" });
      }
      if (call === 2) {
        return status(503, { error: { code: "ServiceUnavailable" } });
      }
      return ok({ value: [] });
    });
    const result = await clientFor(server).gatewayCertificateAuthorityListByService(GATEWAY_PARAMS);
    expect(result).toEqual({ value: [] });
    expect(server.count).toBe(3);
    expect(server.calls.map((call) => call.method)).toEqual(["GET", "GET", "GET"]);
  });
});
