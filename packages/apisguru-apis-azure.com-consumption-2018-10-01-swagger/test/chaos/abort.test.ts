import { beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../../src/client";
import { createChaosServer, hangUntilAborted, jsonResponse, type ChaosServer } from "./mock-server";

const OPERATIONS = "/providers/Microsoft.Consumption/operations";

let server: ChaosServer;

beforeEach(() => {
  server = createChaosServer();
});

function operations(client: OrchidClient, signal?: AbortSignal): Promise<unknown> {
  return client.request("GET", OPERATIONS, signal === undefined ? {} : { signal });
}

describe("chaos: AbortController timeouts", () => {
  test("a hanging response times out after timeoutMs", async () => {
    server.route(OPERATIONS, hangUntilAborted());
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 10, maxRetries: 0 });
    const started = Date.now();
    await expect(operations(client)).rejects.toThrow("Request timed out after 10ms");
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a timeout is not retried (it is a terminal deadline, not a transient error)", async () => {
    server.route(OPERATIONS, hangUntilAborted());
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 10, maxRetries: 3, baseDelayMs: 1 });
    await expect(operations(client)).rejects.toThrow("timed out");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("a slow first attempt that recovers inside the deadline succeeds", async () => {
    server.route(OPERATIONS, async (_request, attempt) => {
      await new Promise((resolve) => setTimeout(resolve, attempt === 1 ? 5 : 0));
      return jsonResponse({ value: [] });
    });
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 250, maxRetries: 1 });
    await expect(operations(client)).resolves.toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("a caller abort is terminal and never retried", async () => {
    server.route(OPERATIONS, hangUntilAborted());
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5_000, maxRetries: 3, baseDelayMs: 1 });
    const pending = operations(client, controller.signal);
    setTimeout(() => controller.abort(new Error("caller gave up")), 5);
    await expect(pending).rejects.toThrow("caller gave up");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("an already aborted signal short-circuits before any request", async () => {
    const controller = new AbortController();
    controller.abort(new Error("already aborted"));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(operations(client, controller.signal)).rejects.toThrow("already aborted");
    expect(server.hits(OPERATIONS)).toBe(0);
  });

  test("the abort reason is forwarded to the in-flight request signal", async () => {
    server.route(OPERATIONS, hangUntilAborted());
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5_000, maxRetries: 0 });
    const pending = operations(client, controller.signal);
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow();
    expect(server.requests[0]?.signal?.aborted).toBe(true);
  });

  test("an abort during retry backoff stops the loop immediately", async () => {
    server.route(OPERATIONS, () => jsonResponse({}, 503));
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 5, baseDelayMs: 50 });
    const pending = operations(client, controller.signal);
    setTimeout(() => controller.abort(new Error("stopped during backoff")), 10);
    await expect(pending).rejects.toThrow("stopped during backoff");
    expect(server.hits(OPERATIONS)).toBe(1);
  });
});
