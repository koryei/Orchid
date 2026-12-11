import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { FraudDetectorAbortError, FraudDetectorClient } from "../src/client";
import { StatefulMockServer, jsonScenario } from "./mock-server";

let server: StatefulMockServer;
let baseUrl: string;

beforeEach(async () => {
  server = new StatefulMockServer();
  baseUrl = await server.start();
});

afterEach(async () => {
  await server.stop();
});

async function caught(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the call to fail, but it succeeded");
}

/** Waits until the mock has received at least `count` requests. */
async function waitForHits(count: number): Promise<void> {
  for (let i = 0; i < 200 && server.hits < count; i += 1) {
    await Bun.sleep(2);
  }
}

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via the per-attempt timeout", async () => {
    server.setFallback({ status: 200, body: "{}", delayMs: 400 });
    const client = new FraudDetectorClient({
      baseUrl,
      fetch: globalThis.fetch,
      timeoutMs: 40,
      maxRetries: 0,
    });
    const error = await caught(() => client.getListsMetadata());
    expect(error.message.length).toBeGreaterThan(0);
  });

  test("retries after a timeout when retries remain", async () => {
    server.enqueue({ status: 200, body: "{}", delayMs: 300 }, jsonScenario({ lists: [] }));
    const client = new FraudDetectorClient({
      baseUrl,
      fetch: globalThis.fetch,
      timeoutMs: 60,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const res = await client.getListsMetadata();
    expect(res).toEqual({ lists: [] });
    expect(server.hits).toBe(2);
  });

  test("forwards an external AbortController abort", async () => {
    server.setFallback({ status: 200, body: "{}", delayMs: 300 });
    const controller = new AbortController();
    const client = new FraudDetectorClient({ baseUrl, fetch: globalThis.fetch, maxRetries: 0 });
    const pending = client.getListsMetadata(undefined, { signal: controller.signal });
    await waitForHits(1);
    controller.abort();
    const error = await caught(() => pending);
    expect(error).toBeInstanceOf(FraudDetectorAbortError);
  });

  test("an already-aborted signal never reaches the network", async () => {
    server.setFallback(jsonScenario({ lists: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new FraudDetectorClient({ baseUrl, fetch: globalThis.fetch, maxRetries: 0 });
    const error = await caught(() =>
      client.getListsMetadata(undefined, { signal: controller.signal })
    );
    expect(error).toBeInstanceOf(FraudDetectorAbortError);
    expect(server.hits).toBe(0);
  });

  test("an abort is not retried even when retries remain", async () => {
    server.setFallback({ status: 200, body: "{}", delayMs: 300 });
    const controller = new AbortController();
    const client = new FraudDetectorClient({
      baseUrl,
      fetch: globalThis.fetch,
      maxRetries: 3,
      baseDelayMs: 1,
    });
    const pending = client.getListsMetadata(undefined, { signal: controller.signal });
    await waitForHits(1);
    controller.abort();
    await caught(() => pending);
    await Bun.sleep(20);
    expect(server.hits).toBe(1);
  });

  test("does not abort when the request finishes in time", async () => {
    server.setFallback(jsonScenario({ lists: [{ name: "l1" }] }));
    const client = new FraudDetectorClient({
      baseUrl,
      fetch: globalThis.fetch,
      timeoutMs: 500,
    });
    const res = await client.getListsMetadata();
    expect(res).toEqual({ lists: [{ name: "l1" }] });
  });
});
