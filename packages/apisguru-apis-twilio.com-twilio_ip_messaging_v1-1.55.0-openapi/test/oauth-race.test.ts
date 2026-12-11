import { afterEach, describe, expect, test } from "bun:test";
import { IpMessagingError, createClient } from "../src/client";
import { ChaosServer, utf8Base64 } from "./chaos-server";

const SERVICE_SID = "IS00000000000000000000000000000000";
const ACCOUNT_SID = "AC00000000000000000000000000000000";
const AUTH_TOKEN = "race-token";

const server = new ChaosServer();

afterEach(() => {
  server.stop();
});

function start(): ChaosServer {
  server.start();
  return server;
}

function authed(extra: { maxRetries?: number; baseDelayMs?: number } = {}) {
  return createClient({
    baseUrl: server.baseUrl,
    accountSid: ACCOUNT_SID,
    authToken: AUTH_TOKEN,
    maxRetries: extra.maxRetries ?? 1,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("oauth refresh: single-flight credential resolution", () => {
  test("concurrent callers all share one resolved credential", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID }, repeat: 6 });
    const client = authed();
    await Promise.all([1, 2, 3, 4, 5, 6].map(() => client.fetchService(SERVICE_SID)));
    expect(mock.hits).toBe(6);
    const expected = `Basic ${utf8Base64(`${ACCOUNT_SID}:${AUTH_TOKEN}`)}`;
    for (const call of mock.received) expect(call.auth).toBe(expected);
  });

  test("a refresh that fails with a 401 does not poison later calls", async () => {
    const mock = start();
    mock.plan({ status: 401, body: { message: "expired" } }, { status: 200, body: { sid: SERVICE_SID } });
    const client = authed({ maxRetries: 0 });
    const error = await client.fetchService(SERVICE_SID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as IpMessagingError).status).toBe(401);
    const service = await client.fetchService(SERVICE_SID);
    expect(service.sid).toBe(SERVICE_SID);
    expect(mock.hits).toBe(2);
  });

  test("a retryable failure during a shared refresh still resolves the next call", async () => {
    const mock = start();
    mock.plan({ status: 503, body: {} }, { status: 200, body: { sid: SERVICE_SID } });
    const client = authed({ maxRetries: 1 });
    expect((await client.fetchService(SERVICE_SID)).sid).toBe(SERVICE_SID);
    expect(mock.hits).toBe(2);
    for (const call of mock.received) expect(call.auth).not.toBeNull();
  });

  test("a pre-encoded basicAuth credential bypasses resolution entirely", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID } });
    const encoded = utf8Base64(`${ACCOUNT_SID}:${AUTH_TOKEN}`);
    const client = createClient({ baseUrl: server.baseUrl, basicAuth: `${ACCOUNT_SID}:${AUTH_TOKEN}` });
    await client.fetchService(SERVICE_SID);
    expect(mock.received[0]?.auth).toBe(`Basic ${encoded}`);
  });

  test("no Authorization header is sent when credentials are absent", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID } });
    const client = createClient({ baseUrl: server.baseUrl });
    await client.fetchService(SERVICE_SID);
    expect(mock.received[0]?.auth).toBeNull();
  });

  test("an account sid without a token sends no Authorization header", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID } });
    const client = createClient({ baseUrl: server.baseUrl, accountSid: ACCOUNT_SID });
    await client.fetchService(SERVICE_SID);
    expect(mock.received[0]?.auth).toBeNull();
  });
});

describe("oauth refresh: races under retry pressure", () => {
  test("interleaved 429 retries keep a single stable credential", async () => {
    const mock = start();
    mock.plan(
      { status: 429, body: {}, headers: { "Retry-After": "0" } },
      { status: 200, body: { sid: SERVICE_SID } },
      { status: 200, body: { sid: SERVICE_SID } }
    );
    const client = authed({ maxRetries: 2 });
    const results = await Promise.all([client.fetchService(SERVICE_SID), client.fetchService(SERVICE_SID)]);
    expect(results.map((r) => r.sid)).toEqual([SERVICE_SID, SERVICE_SID]);
    const auths = new Set(mock.received.map((r) => r.auth));
    expect(auths.size).toBe(1);
  });

  test("ten parallel writers never observe a half-written credential", async () => {
    const mock = start();
    mock.plan({ status: 201, body: { sid: "IM1" }, repeat: 10 });
    const client = authed();
    await Promise.all(
      Array.from({ length: 10 }, (_value, index) =>
        client.createMessage(SERVICE_SID, "CH1", { body: `m${index}` })
      )
    );
    const expected = `Basic ${utf8Base64(`${ACCOUNT_SID}:${AUTH_TOKEN}`)}`;
    expect(mock.hits).toBe(10);
    for (const call of mock.received) {
      expect(call.auth).toBe(expected);
      expect(call.contentType).toBe("application/x-www-form-urlencoded");
    }
  });

  test("credential refresh is not shared across separate clients", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID }, repeat: 2 });
    const first = createClient({ baseUrl: server.baseUrl, accountSid: "AC1", authToken: "one" });
    const second = createClient({ baseUrl: server.baseUrl, accountSid: "AC2", authToken: "two" });
    await Promise.all([first.fetchService(SERVICE_SID), second.fetchService(SERVICE_SID)]);
    const auths = mock.received.map((r) => r.auth);
    expect(new Set(auths).size).toBe(2);
    expect(auths).toContain(`Basic ${utf8Base64("AC1:one")}`);
    expect(auths).toContain(`Basic ${utf8Base64("AC2:two")}`);
  });

  test("a token containing a colon is encoded verbatim", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID } });
    const client = createClient({ baseUrl: server.baseUrl, accountSid: "AC1", authToken: "a:b:c" });
    await client.fetchService(SERVICE_SID);
    expect(mock.received[0]?.auth).toBe(`Basic ${utf8Base64("AC1:a:b:c")}`);
  });

  test("the auth token never appears in a thrown error message", async () => {
    const mock = start();
    mock.plan({ status: 400, body: { message: `bad credential ${AUTH_TOKEN}` } });
    const client = authed({ maxRetries: 0 });
    const error = (await client.fetchService(SERVICE_SID).catch((e: unknown) => e)) as IpMessagingError;
    expect(error.message).not.toContain(AUTH_TOKEN);
    expect(JSON.stringify(error.body)).not.toContain(AUTH_TOKEN);
  });

  test("non-Latin1 credentials fail fast without issuing a request", async () => {
    const mock = start();
    mock.plan({ status: 200, body: { sid: SERVICE_SID } });
    const client = createClient({ baseUrl: server.baseUrl, accountSid: "AC1", authToken: "tøken-✓" });
    const error = await client.fetchService(SERVICE_SID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(mock.hits).toBe(0);
  });
});
