import { describe, expect, test } from "bun:test";
import { ApiError, SearchServiceClient, type FetchLike } from "../src/client";
import { chaos, delay, empty, hang, json, malformed } from "./chaos-harness";

const SOURCE = {
  name: "mydocdbdatasource",
  type: "cosmosdb",
  credentials: { connectionString: "AccountEndpoint=https://cosmos.example.test" },
  container: { name: "myDocDbCollectionId" },
};

function clientFor(baseUrl: string, extra: Record<string, unknown> = {}): SearchServiceClient {
  return new SearchServiceClient({ baseUrl, apiKey: "chaos-key", baseDelayMs: 1, ...extra });
}

describe("chaos: 429 rate limiting", () => {
  test("honours a Retry-After delay before the retry succeeds", async () => {
    const server = chaos((call) => (call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(SOURCE)));
    const client = clientFor(server.baseUrl, { maxRetries: 2 });
    const started = Date.now();
    const result = await client.getDataSource("mydocdbdatasource");
    const elapsed = Date.now() - started;
    expect(result.name).toBe("mydocdbdatasource");
    expect(server.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("surfaces ApiError 429 once the retry budget is exhausted", async () => {
    const server = chaos(() => json({ message: "quota" }, 429, { "Retry-After": "0" }));
    const client = clientFor(server.baseUrl, { maxRetries: 2 });
    const error = await client.listIndexes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(server.calls).toHaveLength(3);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const server = chaos((call) => (call < 3 ? json({ message: "throttled" }, 429) : json({ value: [] })));
    const client = clientFor(server.baseUrl, { maxRetries: 2, baseDelayMs: 5 });
    const started = Date.now();
    const result = await client.listSkillsets();
    expect(result.value).toEqual([]);
    expect(server.calls).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(10);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = chaos((call) => (call === 1 ? json({ message: "bad gateway" }, 502) : json({ value: [] })));
    const result = await clientFor(server.baseUrl, { maxRetries: 2 }).listSynonymMaps();
    expect(result.value).toEqual([]);
    expect(server.calls).toHaveLength(2);
  });

  test("retries a 503 and then succeeds", async () => {
    const server = chaos((call) => (call === 1 ? json({ message: "unavailable" }, 503) : json({ documentCount: 3 })));
    const result = await clientFor(server.baseUrl, { maxRetries: 2 }).getIndexStatistics("hotels");
    expect(result.documentCount).toBe(3);
    expect(server.calls).toHaveLength(2);
  });

  test("walks through 502, 503 and 504 before a 200", async () => {
    const statuses = [502, 503, 504];
    const server = chaos((call) =>
      call <= statuses.length ? json({ message: `outage ${call}` }, statuses[call - 1] ?? 500) : json({ counters: {} })
    );
    const result = await clientFor(server.baseUrl, { maxRetries: 3 }).getServiceStatistics();
    expect(result.counters).toEqual({});
    expect(server.calls).toHaveLength(4);
  });

  test("does not retry a non-retryable 500", async () => {
    const server = chaos(() => json({ message: "boom" }, 500));
    const error = await clientFor(server.baseUrl, { maxRetries: 3 }).listIndexers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.calls).toHaveLength(1);
  });

  test("retries a connection failure and reports it once retries run out", async () => {
    const server = chaos(() => json({}));
    const baseUrl = server.baseUrl;
    server.stop();
    const error = await clientFor(baseUrl, { maxRetries: 1 }).listIndexes().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain("chaos-key");
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const server = chaos(() => hang(300));
    const client = clientFor(server.baseUrl, { timeoutMs: 20, maxRetries: 0 });
    const started = Date.now();
    const error = await client.listIndexes().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(server.calls).toHaveLength(1);
  });

  test("an aborted attempt ends the retry chain instead of looping", async () => {
    const server = chaos(() => hang(300));
    const client = clientFor(server.baseUrl, { timeoutMs: 10, maxRetries: 2 });
    const error = await client.listDataSources().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.calls).toHaveLength(1);
  });

  test("a caller AbortSignal cancels a pending request", async () => {
    const server = chaos(() => hang(300));
    const controller = new AbortController();
    const client = clientFor(server.baseUrl, { timeoutMs: 5000, maxRetries: 0 });
    const pending = client.listIndexes({ signal: controller.signal }).catch((err: unknown) => err);
    await delay(20);
    controller.abort();
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  test("a timeout on one endpoint does not poison the next call", async () => {
    const server = chaos((call) => (call === 1 ? hang(300) : json({ value: [] })));
    const client = clientFor(server.baseUrl, { timeoutMs: 20, maxRetries: 0 });
    await client.listIndexes().catch(() => undefined);
    const recovered = await client.listIndexes();
    expect(recovered.value).toEqual([]);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 raises a Malformed JSON ApiError", async () => {
    const server = chaos(() => malformed(200));
    const error = await clientFor(server.baseUrl).listIndexes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("truncated JSON on a 503 keeps the raw body and status", async () => {
    const server = chaos(() => malformed(503));
    const error = await clientFor(server.baseUrl, { maxRetries: 0 }).listSkillsets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe('{"value": [1,');
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const server = chaos(() => empty(204));
    const client = clientFor(server.baseUrl);
    await expect(client.deleteIndex("hotels")).resolves.toBeUndefined();
    await expect(client.getIndex("hotels")).resolves.toBeUndefined();
    expect(server.calls.map((call) => call.method)).toEqual(["DELETE", "GET"]);
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const server = chaos(() => new Response("", { status: 200 }));
    await expect(clientFor(server.baseUrl).listSynonymMaps()).resolves.toBeUndefined();
  });

  test("null JSON stays null and does not become undefined", async () => {
    const server = chaos(() => json(null));
    await expect(clientFor(server.baseUrl).getServiceStatistics()).resolves.toBeNull();
  });
});
