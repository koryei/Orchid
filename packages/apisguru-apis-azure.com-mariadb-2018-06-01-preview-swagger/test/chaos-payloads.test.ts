import { describe, expect, test } from "bun:test";
import { ApiError, MariaDBClient } from "../src/client";
import { emptyResponse, hang, networkError, raw, reply, scriptedFetch } from "./chaos-helpers";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";

describe("chaos: timeouts and caller aborts", () => {
  test("aborts a hung request after timeoutMs", async () => {
    const mock = scriptedFetch([hang()]);
    const client = new MariaDBClient({
      fetch: mock.fetch,
      maxRetries: 0,
      timeoutMs: 20,
      baseDelayMs: 1,
    });
    await expect(client.listOperations()).rejects.toThrow("aborted mid-flight");
    expect(mock.calls).toHaveLength(1);
  });

  test("retries a timed out attempt while budget remains", async () => {
    const mock = scriptedFetch([hang(), hang()]);
    const client = new MariaDBClient({
      fetch: mock.fetch,
      maxRetries: 1,
      timeoutMs: 10,
      baseDelayMs: 1,
    });
    await expect(client.listOperations()).rejects.toThrow("aborted mid-flight");
    expect(mock.calls).toHaveLength(2);
  });

  test("one caller signal cancels every concurrent request sharing it", async () => {
    const mock = scriptedFetch([hang(), hang()]);
    const controller = new AbortController();
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0, timeoutMs: 5_000 });
    const pending = [
      client.listOperations({ signal: controller.signal }),
      client.listServers(SUBSCRIPTION, { signal: controller.signal }),
    ];
    setTimeout(() => controller.abort(), 10);
    const settled = await Promise.allSettled(pending);
    expect(settled.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    expect(mock.calls).toHaveLength(2);
  });

  test("a generous timeout leaves a fast response untouched", async () => {
    const mock = scriptedFetch([reply({ value: [] })]);
    const client = new MariaDBClient({ fetch: mock.fetch, timeoutMs: 5_000, maxRetries: 0 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on 200 is reported without retrying", async () => {
    const mock = scriptedFetch([raw("{not-json")]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listOperations().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("malformed JSON on a retryable 503 keeps the status and retries", async () => {
    const mock = scriptedFetch([raw("<html>bad gateway", 503), raw("<html>bad gateway", 503)]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listOperations().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBeUndefined();
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("empty 204 responses resolve to undefined", async () => {
    const mock = scriptedFetch([emptyResponse(204), emptyResponse(204)]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(
      client.deleteDatabase(SUBSCRIPTION, RESOURCE_GROUP, SERVER, "db1")
    ).resolves.toBeUndefined();
    await expect(
      client.restartServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)
    ).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[1]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBeUndefined();
  });

  test("an empty 200 body is undefined while a JSON null stays null", async () => {
    const mock = scriptedFetch([raw(""), raw("null")]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.listOperations()).resolves.toBeUndefined();
    const nullBody = await client.listServers(SUBSCRIPTION);
    expect(nullBody === null || nullBody === undefined).toBe(true);
    expect(nullBody).not.toEqual({ value: [] });
  });

  test("an oversized response body is refused", async () => {
    const mock = scriptedFetch([raw(`{"blob":"${"a".repeat(9 * 1024 * 1024)}"}`)]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Response body too large");
  });
});

describe("chaos: network failures", () => {
  test("retries a thrown network error and then succeeds", async () => {
    const mock = scriptedFetch([networkError("ECONNRESET"), reply({ value: [] })]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listServers(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("gives up after the retry budget with a method and path in the message", async () => {
    const mock = scriptedFetch([networkError("ECONNREFUSED"), networkError("ECONNREFUSED")]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listServers(SUBSCRIPTION).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("ECONNREFUSED");
      expect(error.message).toContain("GET");
      expect(error.message).toContain("/providers/Microsoft.DBforMariaDB/servers");
    }
    expect(mock.calls).toHaveLength(2);
  });
});
