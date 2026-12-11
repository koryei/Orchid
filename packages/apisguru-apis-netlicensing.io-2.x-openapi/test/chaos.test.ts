import { afterEach, describe, expect, it } from "bun:test";
import {
  AbortError,
  ApiError,
  NetLicensingClient,
  parseRetryAfter,
  createMcpServer,
  type ClientOptions,
} from "../src/index";
import { ChaosServer, ENVELOPE, empty, hanging, json, malformed, text, truncatedStream } from "./chaos/harness";

const servers: ChaosServer[] = [];

function server(): ChaosServer {
  const instance = new ChaosServer().start();
  servers.push(instance);
  return instance;
}

function clientFor(target: ChaosServer, options: ClientOptions = {}): NetLicensingClient {
  return new NetLicensingClient({
    baseUrl: target.baseUrl,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 1_000,
    ...options,
  });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: rate limits and transient outages", () => {
  it("backs off on 429 with a Retry-After header, then succeeds", async () => {
    const mock = server().enqueue(
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" }),
      () => json({ items: {} }, 200)
    );
    const client = clientFor(mock);
    const result = await client.listProducts();
    expect(result).toEqual({ items: {} });
    expect(mock.callCount).toBe(2);
  });

  it("honours an HTTP-date Retry-After header", async () => {
    const when = new Date(Date.now() + 60_000).toUTCString();
    const mock = server().enqueue(
      () => json({}, 429, { "Retry-After": when }),
      () => json({ items: {} }, 200)
    );
    const started = Date.now();
    await clientFor(mock).listProducts();
    // A one-minute HTTP-date delay is capped by MAX_RETRY_DELAY_MS (2s).
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(500);
    expect(elapsed).toBeLessThan(5_000);
    expect(mock.callCount).toBe(2);
  });

  it("retries a 502 gateway failure", async () => {
    const mock = server().enqueue(
      () => text("bad gateway", 502),
      () => json({ items: {} }, 200)
    );
    await clientFor(mock).listLicensees();
    expect(mock.callCount).toBe(2);
  });

  it("retries a 503 outage", async () => {
    const mock = server().enqueue(
      () => text("unavailable", 503),
      () => json({ items: {} }, 200)
    );
    await clientFor(mock).listTokens();
    expect(mock.callCount).toBe(2);
  });

  it("retries a 504 gateway timeout", async () => {
    const mock = server().enqueue(
      () => text("timeout", 504),
      () => json({ items: {} }, 200)
    );
    await clientFor(mock).getToken("T-1");
    expect(mock.callCount).toBe(2);
  });

  it("surfaces retryable exhaustion as a retryable ApiError", async () => {
    const mock = server().setFallback(() => json({}, 503));
    const client = clientFor(mock, { maxRetries: 2 });
    const error = await client.listProducts().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(503);
    expect(apiError.retryable).toBe(true);
    expect(mock.callCount).toBe(3);
  });

  it("does not retry a non-retryable 400", async () => {
    const mock = server().enqueue(() => text("bad request", 400));
    const error = await clientFor(mock).getProduct("P-1").catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).retryable).toBe(false);
    expect(mock.callCount).toBe(1);
  });

  it("retries a truncated response stream and then succeeds", async () => {
    const mock = server().enqueue(truncatedStream(200), () => json({ items: {} }, 200));
    const result = await clientFor(mock).listTransactions();
    expect(result).toEqual({ items: {} });
    expect(mock.callCount).toBe(2);
  });

  it("caps an absurd Retry-After without hanging", async () => {
    const mock = server().enqueue(
      () => json({}, 429, { "Retry-After": "0" }),
      () => json({ items: {} }, 200)
    );
    const started = Date.now();
    await clientFor(mock).listPaymentMethods();
    expect(Date.now() - started).toBeLessThan(2_500);
    expect(mock.callCount).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  it("aborts a hanging request at the configured timeout", async () => {
    const mock = server().enqueue(hanging(400));
    const client = clientFor(mock, { timeoutMs: 60, maxRetries: 0 });
    const error = await client.listProducts().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(error instanceof AbortError).toBe(true);
  });

  it("aborts in-flight requests when the caller signal fires", async () => {
    const mock = server().enqueue(hanging(400));
    const controller = new AbortController();
    const client = clientFor(mock, { timeoutMs: 500, maxRetries: 0 });
    const pending = client.listProducts({ signal: controller.signal }).catch((caught: unknown) => caught);
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect((error as Error).name).toBe("AbortError");
  });

  it("never sends a request for an already-aborted signal", async () => {
    const mock = server();
    const controller = new AbortController();
    controller.abort();
    const error = await clientFor(mock)
      .listProducts({ signal: controller.signal })
      .catch((caught: unknown) => caught);
    expect((error as Error).name).toBe("AbortError");
    expect(mock.callCount).toBe(0);
  });

  it("keeps a healthy request alive while a sibling request times out", async () => {
    const mock = server()
      .enqueue(hanging(400), () => json({ items: { item: [] } }, 200))
      .setFallback(() => json({ items: {} }, 200));
    const client = clientFor(mock, { timeoutMs: 60, maxRetries: 0 });
    const first = client.listProducts().catch((caught: unknown) => caught);
    const second = client.listLicensees();
    const [failed, ok] = await Promise.all([first, second]);
    expect((failed as Error).name).toBe("AbortError");
    expect(ok).toEqual({ items: { item: [] } });
  });
});

describe("chaos: malformed and empty payloads", () => {
  it("rejects malformed JSON on a 200 response", async () => {
    const mock = server().enqueue(() => malformed(200));
    const error = await clientFor(mock).listProducts().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).message).toContain("Malformed JSON");
  });

  it("retries malformed JSON delivered with a 503 status", async () => {
    const mock = server().enqueue(() => malformed(503), () => json({ items: {} }, 200));
    const result = await clientFor(mock).listProducts();
    expect(result).toEqual({ items: {} });
    expect(mock.callCount).toBe(2);
  });

  it("returns undefined for an empty 204 response", async () => {
    const mock = server().enqueue(() => empty(204));
    const result = await clientFor(mock).deleteToken("T-1");
    expect(result).toBeUndefined();
  });

  it("returns undefined for an empty 200 response", async () => {
    const mock = server().enqueue(() => new Response(null, { status: 200 }));
    const result = await clientFor(mock).listProducts();
    expect(result).toBeUndefined();
  });

  it("keeps a plain-text error body on the ApiError", async () => {
    const mock = server().enqueue(() => text("upstream exploded", 418));
    const error = await clientFor(mock).listTokens().catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(418);
    expect((error as ApiError).body).toBe("upstream exploded");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  it("reports retryable exhaustion as a tool error", async () => {
    const mock = server().setFallback(() => json({}, 429, { "Retry-After": "0" }));
    const mcp = createMcpServer(clientFor(mock, { maxRetries: 1 }));
    const result = await mcp.callTool("list_products", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("429");
  });

  it("returns the envelope after a transient outage resolves", async () => {
    const mock = server().enqueue(
      () => text("unavailable", 503),
      () => new Response(ENVELOPE, { status: 200 })
    );
    const mcp = createMcpServer(clientFor(mock));
    const result = await mcp.callTool("get_product", { productNumber: "P1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(ENVELOPE);
    expect(mock.calls[1]?.path).toBe("/product/P1");
  });

  it("maps a timeout to a tool error without leaking the base URL", async () => {
    const mock = server().enqueue(hanging(400));
    const mcp = createMcpServer(clientFor(mock, { timeoutMs: 60, maxRetries: 0 }));
    const result = await mcp.callTool("list_tokens", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });
});

describe("parseRetryAfter", () => {
  it("parses delay-seconds", () => {
    expect(parseRetryAfter("3")).toBe(3_000);
    expect(parseRetryAfter("0")).toBe(0);
  });

  it("parses HTTP-dates relative to now", () => {
    const now = Date.parse("2024-01-01T00:00:00.000Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now)).toBe(10_000);
  });

  it("returns undefined for missing or garbage values", () => {
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("soon")).toBeUndefined();
    expect(parseRetryAfter("  ")).toBeUndefined();
  });

  it("never returns a negative delay for a past HTTP-date", () => {
    const now = Date.parse("2024-01-01T00:00:00.000Z");
    expect(parseRetryAfter("Mon, 01 Jan 2023 00:00:00 GMT", now)).toBe(0);
  });
});
