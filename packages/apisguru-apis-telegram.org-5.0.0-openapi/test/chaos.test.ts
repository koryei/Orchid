/**
 * Stateful chaos mock HTTP suite for the Telegram Bot API SDK.
 *
 * A local `Bun.serve` mock changes its behaviour per request: 429 rate limits
 * with `Retry-After`, 502/503/504 transient outages, hangs that trip the
 * `AbortController` timeout, malformed JSON and empty 204 bodies. Assertions
 * check observable behaviour, never the mock itself.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { TelegramApiError, TelegramClient } from "../src/client";
import type { TelegramClientOptions } from "../src/client";
import { apiError, ok, startMock } from "./mock-server";
import type { MockServer } from "./mock-server";

const TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

let mock: MockServer;

beforeAll(() => {
  mock = startMock();
});

afterAll(() => {
  mock.stop();
});

beforeEach(() => {
  mock.reset();
});

function makeClient(options: Partial<TelegramClientOptions> = {}): TelegramClient {
  return new TelegramClient({
    token: TOKEN,
    baseUrl: mock.baseUrl,
    maxRetries: 0,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...options,
  });
}

/** Runs `call` and returns the rejection it produced. */
async function failure(call: () => Promise<unknown>): Promise<Error> {
  try {
    await call();
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
  throw new Error("expected the call to reject");
}

/** Dispatches the generic transport call, returning whatever the server sent. */
function dispatch(client: TelegramClient): Promise<unknown> {
  return client.call<unknown>("getMe");
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 and succeeds on the next attempt", async () => {
    mock.script([apiError(429, "Too Many Requests"), ok("pong")]);
    await expect(dispatch(makeClient({ maxRetries: 2 }))).resolves.toBe("pong");
    expect(mock.hits.length).toBe(2);
  });

  test("surfaces retry_after from the 429 envelope as retryAfterMs", async () => {
    mock.script([apiError(429, "Too Many Requests", { parameters: { retry_after: 2 } })]);
    const err = await failure(() => dispatch(makeClient()));
    expect(err).toBeInstanceOf(TelegramApiError);
    expect((err as TelegramApiError).retryAfterMs).toBe(2000);
  });

  test("clamps a hostile retry_after to the 5 second ceiling", async () => {
    mock.script([apiError(429, "Too Many Requests", { parameters: { retry_after: 9999 } })]);
    const err = (await failure(() => dispatch(makeClient()))) as TelegramApiError;
    expect(err.retryAfterMs).toBe(5000);
  });

  test("waits at least the Retry-After header delay before retrying", async () => {
    mock.script([{ ...apiError(429, "Too Many Requests"), headers: { "Retry-After": "0.05" } }, ok(true)]);
    const started = Date.now();
    await expect(dispatch(makeClient({ maxRetries: 1 }))).resolves.toBe(true);
    expect(Date.now() - started).toBeGreaterThanOrEqual(35);
    expect(mock.hits.length).toBe(2);
  });

  test("gives up after maxRetries 429s", async () => {
    const limited = apiError(429, "Too Many Requests");
    mock.script([limited, limited, limited]);
    const err = (await failure(() => dispatch(makeClient({ maxRetries: 2 })))) as TelegramApiError;
    expect(err.status).toBe(429);
    expect(mock.hits.length).toBe(3);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 gateway error", async () => {
    mock.script([apiError(502, "Bad Gateway"), ok("recovered")]);
    await expect(dispatch(makeClient({ maxRetries: 2 }))).resolves.toBe("recovered");
    expect(mock.hits.length).toBe(2);
  });

  test("retries a 503 service unavailable", async () => {
    mock.script([apiError(503, "Service Unavailable"), ok(7)]);
    await expect(makeClient({ maxRetries: 2 }).getChatMembersCount({ chat_id: 1 })).resolves.toBe(7);
    expect(mock.hits.length).toBe(2);
  });

  test("retries a 504 gateway timeout twice", async () => {
    mock.script([apiError(504, "Gateway Timeout"), apiError(504, "Gateway Timeout"), ok([])]);
    await expect(makeClient({ maxRetries: 3 }).getUpdates({ limit: 1 })).resolves.toEqual([]);
    expect(mock.hits.length).toBe(3);
  });

  test("does not retry a 401 unauthorized", async () => {
    mock.script([apiError(401, "Unauthorized"), ok(true)]);
    const err = (await failure(() => dispatch(makeClient({ maxRetries: 3 })))) as TelegramApiError;
    expect(err.status).toBe(401);
    expect(mock.hits.length).toBe(1);
  });

  test("backs off before a retryable attempt", async () => {
    mock.script([apiError(503, "Service Unavailable"), ok(true)]);
    const started = Date.now();
    await expect(dispatch(makeClient({ maxRetries: 1, baseDelayMs: 20 }))).resolves.toBe(true);
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging response once the timeout elapses", async () => {
    mock.script([{ hang: true }]);
    const err = await failure(() => dispatch(makeClient({ timeoutMs: 20 })));
    expect(err.name).toBe("AbortError");
  });

  test("a timeout leaves the client usable for the next call", async () => {
    mock.script([{ hang: true }, ok("after timeout")]);
    const client = makeClient({ timeoutMs: 20 });
    await expect(dispatch(client)).rejects.toThrow();
    await expect(dispatch(client)).resolves.toBe("after timeout");
    expect(mock.hits.length).toBe(2);
  });

  test("a hanging typed SDK call rejects instead of blocking forever", async () => {
    mock.script([{ hang: true }]);
    await expect(makeClient({ timeoutMs: 20 }).sendMessage({ chat_id: 1, text: "hi" })).rejects.toThrow();
  });
});

describe("chaos: malformed and empty responses", () => {
  test("does not crash on a malformed JSON 200 body", async () => {
    mock.script([{ body: "{ this is not json" }]);
    await expect(dispatch(makeClient())).resolves.toBe("{ this is not json");
  });

  test("keeps a truncated envelope as raw text", async () => {
    mock.script([{ body: '{"ok": true, "result": [1, 2' }]);
    const result = await dispatch(makeClient());
    expect(typeof result).toBe("string");
  });

  test("returns undefined for an empty 204 No Content body", async () => {
    mock.script([{ status: 204 }]);
    await expect(makeClient().deleteWebhook()).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    mock.script([{ body: "" }]);
    await expect(dispatch(makeClient())).resolves.toBeUndefined();
  });

  test("treats ok:false inside a 200 envelope as a failure", async () => {
    mock.script([{ body: JSON.stringify({ ok: false, error_code: 400, description: "Bad Request: chat not found" }) }]);
    const err = (await failure(() => makeClient().getChat({ chat_id: 1 }))) as TelegramApiError;
    expect(err.status).toBe(200);
    expect(err.errorCode).toBe(400);
    expect(err.message).toMatch(/chat not found/);
  });

  test("keeps the raw body of a non-JSON error response", async () => {
    mock.script([{ status: 500, body: "upstream exploded" }]);
    const err = (await failure(() => dispatch(makeClient()))) as TelegramApiError;
    expect(err.status).toBe(500);
    expect(err.body).toBe("upstream exploded");
    expect(err.message).toBe("HTTP 500");
  });
});

describe("chaos: stateful request streams", () => {
  test("posts every method to its own Bot API path", async () => {
    mock.script([ok(true), ok(true)]);
    const client = makeClient();
    await dispatch(client);
    await client.setChatTitle({ chat_id: 5, title: "chaos" });
    expect(mock.hits.map((hit) => hit.path)).toEqual([`/bot${TOKEN}/getMe`, `/bot${TOKEN}/setChatTitle`]);
    expect(mock.hits.every((hit) => hit.method === "POST")).toBe(true);
    expect(JSON.parse(mock.hits[1]?.body ?? "{}")).toEqual({ chat_id: 5, title: "chaos" });
  });

  test("survives an alternating chaos stream of retryable failures", async () => {
    mock.script([apiError(503, "Service Unavailable"), apiError(429, "Too Many Requests"), ok("stable")]);
    await expect(dispatch(makeClient({ maxRetries: 3 }))).resolves.toBe("stable");
    expect(mock.hits.length).toBe(3);
  });

  test("keeps independent requests isolated when one of them fails", async () => {
    mock.script([apiError(400, "Bad Request: bad payload"), ok("fine")]);
    const client = makeClient();
    await expect(dispatch(client)).rejects.toThrow(/bad payload/);
    await expect(dispatch(client)).resolves.toBe("fine");
    expect(mock.hits.length).toBe(2);
  });
});
