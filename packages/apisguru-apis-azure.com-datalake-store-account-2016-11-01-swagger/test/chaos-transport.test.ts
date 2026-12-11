import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/index";
import { createChaosServer, messageOf, type ChaosServer } from "./mock-server";

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const OPERATIONS = "/providers/Microsoft.DataLakeStore/operations";

let server: ChaosServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function start(): ChaosServer {
  server = createChaosServer();
  return server;
}

describe("chaos: rate limiting", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    const mock = start();
    mock.script(
      { kind: "json", status: 429, body: { error: "throttled" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { value: [] } }
    );
    const client = new OrchidClient({ baseUrl: mock.url, subscriptionId: SUB, maxRetries: 2, baseDelayMs: 1 });
    expect(await client.operationsList()).toEqual({ value: [] });
    expect(mock.count()).toBe(2);
  });

  test("waits for Retry-After seconds before retrying", async () => {
    const mock = start();
    mock.script(
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "1" } },
      { kind: "json", status: 200, body: { ok: true } }
    );
    const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.operationsList();
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(mock.count()).toBe(2);
  });

  test("throws ApiError 429 once the retry budget is exhausted", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 429, body: { error: "slow down" }, headers: { "Retry-After": "0" } });
    const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 2, baseDelayMs: 1 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(429);
    expect(mock.count()).toBe(3);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and then succeeds`, async () => {
      const mock = start();
      mock.script({ kind: "json", status, body: { error: "unavailable" } }, { kind: "json", status: 200, body: { ok: true } });
      const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 2, baseDelayMs: 1 });
      expect(await client.operationsList()).toEqual({ ok: true });
      expect(mock.count()).toBe(2);
    });
  }

  test("gives up on a persistent 503 with the last status", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 503, body: { error: "down" } });
    const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 1, baseDelayMs: 1 });
    const message = await messageOf(() => client.operationsList());
    expect(message).toContain("503");
    expect(mock.count()).toBe(2);
  });

  test("replays the exact same URL and api-version on every attempt", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 503, body: {} }, { kind: "json", status: 200, body: { ok: true } });
    const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 1, baseDelayMs: 1 });
    await client.operationsList();
    expect(mock.requests.map((request) => request.path)).toEqual([OPERATIONS, OPERATIONS]);
    expect(mock.requests.map((request) => request.apiVersion)).toEqual(["2016-11-01", "2016-11-01"]);
  });

  test("reports a refused connection with the method and path", async () => {
    const mock = createChaosServer();
    const url = mock.url;
    mock.stop();
    const client = new OrchidClient({ baseUrl: url, maxRetries: 2, baseDelayMs: 1 });
    const message = await messageOf(() => client.operationsList());
    expect(message).toContain(`GET ${OPERATIONS}`);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging response once the per-attempt timeout elapses", async () => {
    const mock = start();
    mock.script({ kind: "hang", ms: 1_000 });
    const client = new OrchidClient({ baseUrl: mock.url, timeoutMs: 100, maxRetries: 0 });
    const started = Date.now();
    const message = await messageOf(() => client.operationsList());
    expect(Date.now() - started).toBeLessThan(900);
    expect(message.toLowerCase()).toContain("abort");
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const mock = start();
    mock.script({ kind: "hang", ms: 1_000 }, { kind: "json", status: 200, body: { ok: true } });
    const client = new OrchidClient({ baseUrl: mock.url, timeoutMs: 100, maxRetries: 1, baseDelayMs: 1 });
    expect(await client.operationsList()).toEqual({ ok: true });
    expect(mock.count()).toBe(2);
  });

  test("forwards a caller AbortSignal to the in-flight request", async () => {
    const mock = start();
    mock.script({ kind: "hang", ms: 1_000 });
    const client = new OrchidClient({ baseUrl: mock.url, timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 50);
    const started = Date.now();
    const message = await messageOf(() => client.operationsList({ signal: controller.signal }));
    expect(Date.now() - started).toBeLessThan(900);
    expect(message.toLowerCase()).toContain("abort");
  });

  test("keeps concurrent requests on independent retry budgets", async () => {
    const mock = start();
    mock.script(
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { ok: 1 } },
      { kind: "json", status: 200, body: { ok: 2 } }
    );
    const client = new OrchidClient({ baseUrl: mock.url, subscriptionId: SUB, maxRetries: 2, baseDelayMs: 1 });
    const results = await Promise.all([
      client.operationsList(),
      client.accountsGet({ resourceGroupName: "rg", accountName: "acct" }),
    ]);
    expect(results.length).toBe(2);
    expect(mock.count()).toBe(4);
  });
});
