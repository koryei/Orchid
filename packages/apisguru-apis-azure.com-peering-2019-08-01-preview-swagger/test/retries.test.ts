import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMockTransport, jsonReply } from "./mock";

const SUB = "subId";
const RG = "MyResourceGroup";
const PEERING = "MyPeering";

function clientWith(
  transport: ReturnType<typeof createMockTransport>,
  options: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): OrchidClient {
  return new OrchidClient({
    fetch: transport.fetch,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: options.timeoutMs ?? 1_000,
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is honoured before the retry", async () => {
    const transport = createMockTransport((call) =>
      call.index === 1
        ? jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" })
        : jsonReply({ value: [] })
    );
    const started = Date.now();
    const result = await clientWith(transport).listPeerings(SUB);
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [] });
    expect(transport.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const transport = createMockTransport((call) =>
      call.index <= 2
        ? jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "not-a-number" })
        : jsonReply({ value: [{ name: "p1" }] })
    );
    const result = await clientWith(transport, { baseDelayMs: 2 }).listPeerings(SUB);
    expect(result.value).toHaveLength(1);
    expect(transport.calls).toHaveLength(3);
  });

  test("429 that never clears surfaces ApiError after the retry budget", async () => {
    const transport = createMockTransport(() =>
      jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
    );
    const error = await clientWith(transport, { maxRetries: 2 })
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(transport.calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 each retry once then succeed", async () => {
    const transport = createMockTransport((call) => {
      if (call.index === 1) return jsonReply({ code: "BadGateway" }, 502);
      if (call.index === 2) return jsonReply({ code: "ServiceUnavailable" }, 503);
      if (call.index === 3) return jsonReply({ code: "GatewayTimeout" }, 504);
      return jsonReply({ value: [{ name: "recovered" }] });
    });
    const result = await clientWith(transport, { maxRetries: 3 }).listPeerings(SUB);
    expect(result.value?.[0]?.name).toBe("recovered");
    expect(transport.calls).toHaveLength(4);
  });

  test("503 exhausted raises ApiError carrying the parsed body", async () => {
    const transport = createMockTransport(() => jsonReply({ code: "ServiceUnavailable" }, 503));
    const error = await clientWith(transport, { maxRetries: 1 })
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect((error.body as { code?: string }).code).toBe("ServiceUnavailable");
    }
    expect(transport.calls).toHaveLength(2);
  });

  test("a retryable status carrying malformed JSON still retries", async () => {
    const transport = createMockTransport((call) =>
      call.index === 1 ? { status: 502, text: "<html>bad gateway" } : jsonReply({ value: [] })
    );
    const result = await clientWith(transport).listPeerings(SUB);
    expect(result).toEqual({ value: [] });
    expect(transport.calls).toHaveLength(2);
  });

  test("network failures retry and then succeed", async () => {
    const transport = createMockTransport((call) =>
      call.index === 1 ? { networkError: "socket hang up" } : jsonReply({ value: [] })
    );
    const result = await clientWith(transport).listPeerings(SUB);
    expect(result).toEqual({ value: [] });
    expect(transport.calls).toHaveLength(2);
  });

  test("a persistent network failure is rethrown", async () => {
    const transport = createMockTransport(() => ({ networkError: "connection reset" }));
    const error = await clientWith(transport, { maxRetries: 1 })
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("connection reset");
    }
    expect(transport.calls).toHaveLength(2);
  });

  test("a non-retryable status fails on the first attempt", async () => {
    const transport = createMockTransport(() => jsonReply({ code: "NotFound" }, 404));
    const error = await clientWith(transport)
      .getPeering(SUB, RG, PEERING)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(transport.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the timeout and retried to exhaustion", async () => {
    const transport = createMockTransport(() => ({ hang: true }));
    const error = await clientWith(transport, { timeoutMs: 20, maxRetries: 2 })
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out after 20ms");
    }
    expect(transport.calls).toHaveLength(3);
  });

  test("a hanging server with no retries fails on the first timeout", async () => {
    const transport = createMockTransport(() => ({ hang: true }));
    const error = await clientWith(transport, { timeoutMs: 15, maxRetries: 0 })
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out after 15ms");
    }
    expect(transport.calls).toHaveLength(1);
  });

  test("a caller abort signal stops the request without retrying", async () => {
    const transport = createMockTransport(() => ({ hang: true }));
    const controller = new AbortController();
    const pending = clientWith(transport, { timeoutMs: 5_000 })
      .listPeerings(SUB, { signal: controller.signal })
      .catch((caught: unknown) => caught);
    controller.abort();
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect(transport.calls).toHaveLength(1);
  });

  test("a slow but successful response is not aborted", async () => {
    const transport = createMockTransport(() => jsonReply({ value: [{ name: "slow" }] }));
    const result = await clientWith(transport, { timeoutMs: 500 }).listPeerings(SUB);
    expect(result.value?.[0]?.name).toBe("slow");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const transport = createMockTransport(() => ({ status: 200, text: "{not-json" }));
    const error = await clientWith(transport)
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("an empty 200 body is treated as an empty result", async () => {
    const transport = createMockTransport(() => ({ status: 200, text: "" }));
    const result = await clientWith(transport).listOperations();
    expect(result).toEqual({});
  });

  test("an empty 204 response resolves a delete", async () => {
    const transport = createMockTransport(() => ({ status: 204 }));
    const result = await clientWith(transport).deletePeering(SUB, RG, PEERING);
    expect(result).toBeUndefined();
    expect(transport.calls[0]?.method).toBe("DELETE");
  });

  test("whitespace-only bodies are treated as empty", async () => {
    const transport = createMockTransport(() => ({ status: 200, text: "  \n\t " }));
    const result = await clientWith(transport).listPeerings(SUB);
    expect(result).toEqual({});
  });

  test("a JSON null body is returned as an empty result object", async () => {
    const transport = createMockTransport(() => ({ status: 200, text: "null" }));
    const result = await clientWith(transport).listPeerings(SUB);
    expect(result).toEqual({});
  });

  test("a truncated JSON array is reported as malformed", async () => {
    const transport = createMockTransport(() => ({ status: 200, text: '{"value": [{"name"' }));
    await expect(clientWith(transport).listPeerings(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("an error body that is not JSON is surfaced verbatim", async () => {
    const transport = createMockTransport(() => ({ status: 400, text: "bad request" }));
    const error = await clientWith(transport)
      .listPeerings(SUB)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("bad request");
    }
  });
});
