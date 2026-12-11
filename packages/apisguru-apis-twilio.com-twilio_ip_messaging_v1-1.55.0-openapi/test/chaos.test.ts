import { afterEach, describe, expect, test } from "bun:test";
import { IpMessagingError, createClient } from "../src/client";
import { ChaosServer } from "./chaos-server";

const SERVICE_SID = "IS00000000000000000000000000000000";
const CHANNEL_SID = "CH00000000000000000000000000000000";

const server = new ChaosServer();

afterEach(() => {
  server.stop();
});

function start(): ChaosServer {
  server.start();
  return server;
}

function client(extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}) {
  return createClient({
    baseUrl: server.baseUrl,
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 2_000,
  });
}

async function failure(run: () => Promise<unknown>): Promise<Error> {
  const error = await run().catch((e: unknown) => e);
  expect(error).toBeInstanceOf(Error);
  return error as Error;
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After and succeeds on the retried attempt", async () => {
    const mock = start();
    mock.plan(
      { status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
      { status: 200, body: { sid: SERVICE_SID } }
    );
    const started = performance.now();
    const service = await client().fetchService(SERVICE_SID);
    const elapsed = performance.now() - started;
    expect(service.sid).toBe(SERVICE_SID);
    expect(mock.hits).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const mock = start();
    mock.plan(
      { status: 429, body: {} },
      { status: 429, body: {} },
      { status: 200, body: { sid: SERVICE_SID } }
    );
    const started = performance.now();
    await client({ baseDelayMs: 20 }).fetchService(SERVICE_SID);
    expect(performance.now() - started).toBeGreaterThanOrEqual(50);
    expect(mock.hits).toBe(3);
  });

  test("surfaces the final 429 after exhausting retries", async () => {
    const mock = start();
    mock.plan({ status: 429, body: { message: "still limited" }, headers: { "Retry-After": "0" }, repeat: 3 });
    const error = await failure(() => client({ maxRetries: 2 }).listServices());
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as IpMessagingError).status).toBe(429);
    expect(mock.hits).toBe(3);
  });
});

describe("chaos: transient gateway outages", () => {
  test("retries 502 and recovers", async () => {
    const mock = start();
    mock.plan({ status: 502, body: {} }, { status: 200, body: { sid: SERVICE_SID } });
    expect((await client().fetchService(SERVICE_SID)).sid).toBe(SERVICE_SID);
    expect(mock.hits).toBe(2);
  });

  test("retries 503 and recovers", async () => {
    const mock = start();
    mock.plan({ status: 503, body: {} }, { status: 200, body: { channels: [], meta: {} } });
    await client().listChannels(SERVICE_SID);
    expect(mock.hits).toBe(2);
  });

  test("retries 504 and recovers", async () => {
    const mock = start();
    mock.plan({ status: 504, body: {} }, { status: 200, body: { roles: [] } });
    await client().listRoles(SERVICE_SID);
    expect(mock.hits).toBe(2);
  });

  test("chains mixed retryable statuses before succeeding", async () => {
    const mock = start();
    mock.plan(
      { status: 503, body: {} },
      { status: 429, body: {}, headers: { "Retry-After": "0" } },
      { status: 502, body: {} },
      { status: 200, body: { sid: SERVICE_SID } }
    );
    expect((await client({ maxRetries: 3 }).fetchService(SERVICE_SID)).sid).toBe(SERVICE_SID);
    expect(mock.hits).toBe(4);
  });

  test("does not retry a plain 500 response", async () => {
    const mock = start();
    mock.plan({ status: 500, body: { message: "boom" } }, { status: 200, body: {} });
    const error = await failure(() => client().fetchService(SERVICE_SID));
    expect((error as IpMessagingError).status).toBe(500);
    expect(mock.hits).toBe(1);
  });

  test("respects maxRetries 0 on a 503", async () => {
    const mock = start();
    mock.plan({ status: 503, body: {} }, { status: 200, body: {} });
    const error = await failure(() => client({ maxRetries: 0 }).fetchService(SERVICE_SID));
    expect((error as IpMessagingError).status).toBe(503);
    expect(mock.hits).toBe(1);
  });
});

describe("chaos: timeouts via AbortController", () => {
  test("aborts a hung request instead of waiting forever", async () => {
    const mock = start();
    mock.plan({ status: 200, body: {}, delayMs: 400 });
    const started = performance.now();
    const error = await failure(() => client({ timeoutMs: 20, maxRetries: 0 }).fetchService(SERVICE_SID));
    expect(error.message.toLowerCase()).toContain("abort");
    expect(performance.now() - started).toBeLessThan(300);
    expect(mock.hits).toBe(1);
  });

  test("retries a timed out request before giving up", async () => {
    const mock = start();
    mock.plan({ status: 200, body: {}, delayMs: 400 }, { status: 500, body: { message: "after timeout" } });
    const error = await failure(() => client({ timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 }).fetchService(SERVICE_SID));
    expect((error as IpMessagingError).status).toBe(500);
    expect(mock.hits).toBe(2);
  });

  test("a fast response is unaffected by the timeout budget", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID } });
    expect((await client({ timeoutMs: 2_000 }).fetchService(SERVICE_SID)).sid).toBe(SERVICE_SID);
  });
});

describe("chaos: malformed and truncated payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const mock = start();
    mock.plan({ status: 200, raw: '{"sid": "IS1", ' });
    const error = await failure(() => client().fetchService(SERVICE_SID));
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as IpMessagingError).status).toBe(200);
    expect(mock.hits).toBe(1);
  });

  test("retries a 503 that carries an HTML error page", async () => {
    const mock = start();
    mock.plan({ status: 503, raw: "<html>upstream down</html>" }, { status: 200, body: { sid: SERVICE_SID } });
    expect((await client().fetchService(SERVICE_SID)).sid).toBe(SERVICE_SID);
    expect(mock.hits).toBe(2);
  });

  test("surfaces a truncated response stream", async () => {
    const mock = start();
    mock.plan({ status: 200, truncated: true });
    const error = await failure(() => client({ maxRetries: 0 }).fetchService(SERVICE_SID));
    expect(error).toBeInstanceOf(Error);
    expect(mock.hits).toBe(1);
  });
});

describe("chaos: empty bodies", () => {
  test("a 204 delete resolves with undefined", async () => {
    const mock = start();
    mock.plan({ status: 204 });
    const result = await client().deleteChannel(SERVICE_SID, CHANNEL_SID);
    expect(result).toBeUndefined();
    expect(mock.received[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves with undefined", async () => {
    const mock = start();
    mock.plan({ status: 200, raw: "" });
    const result = await client().updateMessage(SERVICE_SID, CHANNEL_SID, "IM1");
    expect(result).toBeUndefined();
  });

  test("repeated deletes each hit the server exactly once", async () => {
    const mock = start();
    mock.plan({ status: 204, repeat: 3 });
    await client().deleteMessage(SERVICE_SID, CHANNEL_SID, "IM1");
    await client().deleteMessage(SERVICE_SID, CHANNEL_SID, "IM2");
    await client().deleteMessage(SERVICE_SID, CHANNEL_SID, "IM3");
    expect(mock.hits).toBe(3);
    expect(mock.received.map((r) => r.path)).toEqual([
      `/v1/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}/Messages/IM1`,
      `/v1/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}/Messages/IM2`,
      `/v1/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}/Messages/IM3`,
    ]);
  });

  test("a retried POST replays the identical form body", async () => {
    const mock = start();
    mock.plan({ status: 503, body: {} }, { status: 201, body: { sid: "IM9" } });
    await client().createMessage(SERVICE_SID, CHANNEL_SID, { body: "retry me", from: "alice" });
    expect(mock.hits).toBe(2);
    expect(mock.received[0]?.body).toBe(mock.received[1]?.body);
    expect(mock.received[1]?.body).toContain("Body=retry+me");
  });
});
