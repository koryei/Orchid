import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  createChaos,
  emptyScript,
  hangScript,
  jsonScript,
  textScript,
  type Chaos,
} from "./chaos-server";

const SUB = "00000000-0000-0000-0000-000000000000";
const chaos: Chaos = createChaos();

beforeEach(() => {
  chaos.reset();
});

afterAll(() => {
  chaos.stop();
});

function client(options: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: chaos.baseUrl,
    subscriptionId: SUB,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: options.timeoutMs ?? 2_000,
  });
}

describe("chaos: retryable status codes", () => {
  test("429 with Retry-After recovers on the next attempt", async () => {
    chaos.script(
      jsonScript({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      jsonScript({ value: [{ name: "op" }] })
    );
    const result = await client().listOperations();
    expect(result).toEqual({ value: [{ name: "op" }] });
    expect(chaos.requestCount()).toBe(2);
  });

  test("429 with a positive Retry-After is honoured and capped", async () => {
    chaos.script(jsonScript({}, 429, { "Retry-After": "3600" }), jsonScript({ value: [] }));
    const started = Date.now();
    await client().listOperations();
    const elapsed = Date.now() - started;
    expect(chaos.requestCount()).toBe(2);
    expect(elapsed).toBeLessThan(4_000);
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
  });

  test("502 transient outage is retried", async () => {
    chaos.script(jsonScript({ error: { code: "BadGateway" } }, 502), jsonScript({ value: [] }));
    await expect(client().listOperations()).resolves.toEqual({ value: [] });
    expect(chaos.requestCount()).toBe(2);
  });

  test("503 transient outage is retried", async () => {
    chaos.script(jsonScript({ error: { code: "Unavailable" } }, 503), jsonScript({ value: [] }));
    await expect(client().listOperations()).resolves.toEqual({ value: [] });
    expect(chaos.requestCount()).toBe(2);
  });

  test("504 gateway timeout is retried", async () => {
    chaos.script(jsonScript({ error: { code: "GatewayTimeout" } }, 504), jsonScript({ value: [] }));
    await expect(client().listOperations()).resolves.toEqual({ value: [] });
    expect(chaos.requestCount()).toBe(2);
  });

  test("exhausted retries surface an ApiError with the last status", async () => {
    chaos.script(jsonScript({ error: { code: "Unavailable" } }, 503), jsonScript({ error: { code: "Unavailable" } }, 503));
    const error = await client({ maxRetries: 1 }).listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(chaos.requestCount()).toBe(2);
  });

  test("400 is not retried", async () => {
    chaos.script(jsonScript({ error: { code: "BadRequest" } }, 400));
    const error = await client({ maxRetries: 3 }).listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(chaos.requestCount()).toBe(1);
  });

  test("401 is not retried and never leaks the bearer token", async () => {
    chaos.script(jsonScript({ error: { code: "Unauthorized" } }, 401));
    const secured = new OrchidClient({
      baseUrl: chaos.baseUrl,
      maxRetries: 3,
      baseDelayMs: 1,
      headers: { Authorization: "Bearer chaos-secret" },
    });
    const error = await secured.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes("chaos-secret")).toBe(false);
    }
    expect(chaos.requestCount()).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    chaos.script(hangScript());
    const error = await client({ timeoutMs: 40, maxRetries: 0 }).listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(chaos.requestCount()).toBe(1);
  });

  test("a caller AbortSignal cancels the in-flight request", async () => {
    chaos.script(hangScript());
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 0 })
      .listOperations({ signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  test("timeouts are retried before giving up", async () => {
    chaos.script(hangScript(), jsonScript({ value: [] }));
    await expect(client({ timeoutMs: 40, maxRetries: 1 }).listOperations()).resolves.toEqual({ value: [] });
    expect(chaos.requestCount()).toBe(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 becomes an ApiError", async () => {
    chaos.script(textScript("{not-json", 200, { "Content-Type": "application/json" }));
    const error = await client({ maxRetries: 0 }).listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    chaos.script(textScript("<html>gateway</html>", 500));
    const error = await client({ maxRetries: 0 }).listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    chaos.script(emptyScript(204));
    await expect(client().listOperations()).resolves.toBeUndefined();
  });

  test("an empty 200 body also resolves to undefined", async () => {
    chaos.script(emptyScript(200));
    await expect(client().listOperations()).resolves.toBeUndefined();
  });

  test("the metadata endpoint returns raw text and survives an empty body", async () => {
    chaos.script(textScript("<edmx:Edmx />", 200, { "Content-Type": "application/xml" }));
    await expect(client().getMetadata(`subscriptions/${SUB}`)).resolves.toBe("<edmx:Edmx />");
    chaos.script(emptyScript(204));
    await expect(client().getMetadata(`subscriptions/${SUB}`)).resolves.toBe("");
  });
});
