import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { MAX_RETRY_DELAY_MS, parseRetryAfter, retryDelay } from "../src/retry";
import { createMcpServer } from "../src/mcp";
import { startMock, stopAllMocks } from "./mock-server";

afterAll(() => {
  stopAllMocks();
});

const json = (body: unknown): string => JSON.stringify(body);

async function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: unknown) => error
  );
}

describe("chaos: rate limits and Retry-After backoff", () => {
  test("429 is retried and the retry succeeds", async () => {
    const mock = startMock([
      { status: 429, body: json({ message: "slow down" }), headers: { "Retry-After": "0" } },
      { status: 200, body: json({ userId: "u1" }) },
    ]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getUser("u1")).resolves.toEqual({ userId: "u1" });
    expect(mock.hits).toHaveLength(2);
    expect(mock.hits[0]?.path).toBe("/v2/users/u1");
  });

  test("429 exhausted still surfaces the parsed error body", async () => {
    const mock = startMock([{ status: 429, body: json({ message: "too many" }), headers: { "Retry-After": "0" } }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await capture(client.listUsers());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "too many" });
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("Retry-After delta-seconds is converted to milliseconds before retrying", async () => {
    const mock = startMock([
      { status: 429, body: json({ message: "wait" }), headers: { "Retry-After": "0.05" } },
      { status: 200, body: json({ ok: true }) },
    ]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.getMarket();
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(mock.hits).toHaveLength(2);
  });

  test("Retry-After accepts an HTTP-date", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBeUndefined();
    const future = new Date(now + 5000).toUTCString();
    expect(parseRetryAfter(future, now)).toBe(5000);
    expect(retryDelay(future, 0, 10, now)).toBe(2000);
  });

  test("Retry-After seconds are capped at the maximum backoff", () => {
    expect(retryDelay("120", 0, 10)).toBe(MAX_RETRY_DELAY_MS);
    expect(retryDelay("1", 0, 10)).toBe(1000);
  });

  test("invalid Retry-After falls back to the linear base delay", () => {
    expect(parseRetryAfter("soon")).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("0")).toBeUndefined();
    expect(retryDelay("soon", 2, 25)).toBe(75);
  });
});

describe("chaos: transient gateway outages", () => {
  test("502 then success is retried exactly once", async () => {
    const mock = startMock([
      { status: 502, body: json({ message: "bad gateway" }) },
      { status: 200, body: json({ count: 0, list: [] }) },
    ]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listReviews()).resolves.toEqual({ count: 0, list: [] });
    expect(mock.hits).toHaveLength(2);
  });

  test("503 then 504 then success uses one attempt per outage", async () => {
    const mock = startMock([
      { status: 503, body: json({ message: "unavailable" }) },
      { status: 504, body: json({ message: "gateway timeout" }) },
      { status: 200, body: json({ marketplaceId: "m1" }) },
    ]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getMarket()).resolves.toEqual({ marketplaceId: "m1" });
    expect(mock.hits).toHaveLength(3);
  });

  test("504 exhausted reports the status and keeps the raw text body", async () => {
    const mock = startMock([{ status: 504, body: "upstream timed out" }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await capture(client.getMarket());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("upstream timed out");
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("non-retryable 400 is attempted once", async () => {
    const mock = startMock([{ status: 400, body: json({ message: "bad request" }) }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getMarket()).rejects.toThrow("HTTP 400");
    expect(mock.hits).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the per-attempt timeout", async () => {
    const mock = startMock([{ status: 200, body: json({ ok: true }), delayMs: 400 }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 30, maxRetries: 0 });
    const started = Date.now();
    const error = await capture(client.getMarket());
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(350);
  });

  test("a timeout is retried when retries remain", async () => {
    const mock = startMock([{ status: 200, body: json({ ok: true }), delayMs: 200 }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    await capture(client.getMarket());
    expect(mock.hits).toHaveLength(2);
  });

  test("a caller AbortSignal cancels an in-flight request", async () => {
    const mock = startMock([{ status: 200, body: json({ ok: true }), delayMs: 400 }]);
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 5000, maxRetries: 0 });
    const pending = capture(client.getMarket({ signal: controller.signal }));
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).not.toBe("");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected as ApiError", async () => {
    const mock = startMock([{ status: 200, body: "{oops" }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const error = await capture(client.listFiles());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("empty 204 resolves to undefined", async () => {
    const mock = startMock([{ status: 204 }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.getTransaction("t1")).resolves.toBeUndefined();
    expect(mock.hits[0]?.path).toBe("/v2/transactions/t1");
  });

  test("empty 200 body also resolves to undefined", async () => {
    const mock = startMock([{ status: 200, body: "" }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.removeUser("u1")).resolves.toBeUndefined();
  });

  test("multipart uploads keep their body and reach the mock", async () => {
    const mock = startMock([{ status: 200, body: json({ fileId: "f1" }) }]);
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.uploadFile(new Blob(["hello"]), { fileName: "a.txt" })).resolves.toEqual({ fileId: "f1" });
    expect(mock.hits[0]?.method).toBe("POST");
    expect(mock.hits[0]?.contentType).toContain("multipart/form-data");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s share a single token refresh", async () => {
    let refreshes = 0;
    const mock = startMock((hit) =>
      hit.authorization === "Bearer fresh"
        ? { status: 200, body: json({ ok: true }) }
        : { status: 401, body: json({ message: "expired" }) }
    );
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      maxRetries: 2,
      baseDelayMs: 1,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.getMarket(),
      client.getMarket(),
      client.getMarket(),
      client.getMarket(),
      client.getMarket(),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    expect(mock.hits.some((hit) => hit.authorization === "Bearer fresh")).toBe(true);
  });

  test("the refreshed token is cached for later calls", async () => {
    let refreshes = 0;
    const mock = startMock((hit) =>
      hit.authorization === "Bearer fresh" ? { status: 200, body: json({ ok: true }) } : { status: 401 }
    );
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      getToken: async () => {
        refreshes += 1;
        return "fresh";
      },
    });
    await client.getMarket();
    await client.getMarket();
    await client.getMarket();
    expect(refreshes).toBe(1);
    expect(mock.hits.filter((hit) => hit.authorization === "Bearer fresh")).toHaveLength(3);
  });

  test("a failing token provider surfaces the error instead of retrying forever", async () => {
    const mock = startMock([{ status: 401, body: json({ message: "expired" }) }]);
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      maxRetries: 2,
      baseDelayMs: 1,
      getToken: async () => {
        throw new Error("refresh failed");
      },
    });
    await expect(client.getMarket()).rejects.toThrow("refresh failed");
  });

  test("an invalid refreshed token is rejected before it is sent", async () => {
    const mock = startMock([{ status: 401, body: json({ message: "expired" }) }]);
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      getToken: async () => "bad token with spaces",
    });
    await expect(client.getMarket()).rejects.toThrow("Invalid bearer token");
  });
});

describe("chaos: MCP server under failure", () => {
  test("MCP tool retries a 429 and returns the payload", async () => {
    const mock = startMock([
      { status: 429, body: json({ message: "slow" }), headers: { "Retry-After": "0" } },
      { status: 200, body: json({ marketplaceId: "m1" }) },
    ]);
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 2, baseDelayMs: 1 }));
    const result = await server.callTool("get_market", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"marketplaceId":"m1"}');
  });

  test("MCP tool reports a hanging endpoint as an error result", async () => {
    const mock = startMock([{ status: 200, body: json({ ok: true }), delayMs: 300 }]);
    const server = createMcpServer(
      new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 20, maxRetries: 0 })
    );
    const result = await server.callTool("get_market", {});
    expect(result.isError).toBe(true);
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const mock = startMock([{ status: 200, body: "<html>" }]);
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }));
    const result = await server.callTool("list_users", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});
