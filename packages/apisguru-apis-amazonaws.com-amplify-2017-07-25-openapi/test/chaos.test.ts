import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { AmplifyApiError, AmplifyClient, type JsonObject } from "../src/client";
import { MockServer, hangReply, jsonReply, rawReply } from "./mock-server";

const APP_ID = "d1abcdefghijkl";

const server = new MockServer().start();

beforeEach(() => {
  server.reset();
});

afterAll(() => {
  server.stop();
});

function client(overrides: { maxRetries?: number; timeoutMs?: number } = {}): AmplifyClient {
  return new AmplifyClient({ baseUrl: server.url, ...overrides });
}

function at<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) {
    throw new Error(`missing item at index ${index}`);
  }
  return item;
}

describe("chaos: rate limits and transient outages", () => {
  test("retries a 429 only after the Retry-After delay", async () => {
    server.setFallback(jsonReply({ app: { appId: APP_ID } }));
    server.push(jsonReply({ message: "slow down" }, 429, { "Retry-After": "0.2" }));
    const started = performance.now();

    const res = await client({ maxRetries: 3, timeoutMs: 5000 }).getApp(APP_ID);

    const elapsed = performance.now() - started;
    expect(res.app?.appId).toBe(APP_ID);
    expect(server.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(150);
  });

  test("surfaces a 429 with its parsed body once retries are exhausted", async () => {
    server.setFallback(jsonReply({ message: "throttled" }, 429, { "Retry-After": "0" }));

    let caught: unknown;
    try {
      await client({ maxRetries: 1 }).getApp(APP_ID);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AmplifyApiError);
    const apiError = caught as AmplifyApiError;
    expect(apiError.status).toBe(429);
    expect((apiError.body as JsonObject).message).toBe("throttled");
    expect(server.requests).toHaveLength(2);
  });

  test("retries 502 and then succeeds", async () => {
    server.push(jsonReply({ message: "bad gateway" }, 502), jsonReply({ branch: { branchName: "main" } }));

    const res = await client().getBranch(APP_ID, "main");

    expect(res.branch?.branchName).toBe("main");
    expect(server.requests).toHaveLength(2);
  });

  test("rides out a 503 then 504 then 500 outage", async () => {
    server.push(
      jsonReply({}, 503),
      jsonReply({}, 504),
      jsonReply({}, 500),
      jsonReply({ apps: [{ appId: APP_ID }] })
    );

    const res = await client({ maxRetries: 3 }).listApps();

    expect(res.apps).toHaveLength(1);
    expect(server.requests).toHaveLength(4);
  });

  test("gives up on a persistent 504 after maxRetries attempts", async () => {
    server.setFallback(jsonReply({}, 504));

    await expect(client({ maxRetries: 2 }).getApp(APP_ID)).rejects.toBeInstanceOf(AmplifyApiError);

    expect(server.requests).toHaveLength(3);
  });

  test("makes exactly one attempt when maxRetries is zero", async () => {
    server.setFallback(jsonReply({}, 503));

    await expect(client({ maxRetries: 0 }).getApp(APP_ID)).rejects.toBeInstanceOf(AmplifyApiError);

    expect(server.requests).toHaveLength(1);
  });

  test("does not retry client errors", async () => {
    for (const status of [400, 401, 403, 404]) {
      server.reset(jsonReply({ message: `status ${status}` }, status));
      await expect(client().getApp(APP_ID)).rejects.toMatchObject({ status });
      expect(server.requests).toHaveLength(1);
    }
  });

  test("falls back to exponential backoff when Retry-After is not a number", async () => {
    server.push(
      jsonReply({}, 503, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      jsonReply({ app: { appId: APP_ID } })
    );
    const started = performance.now();

    await client({ maxRetries: 1 }).getApp(APP_ID);

    expect(performance.now() - started).toBeLessThan(1000);
    expect(server.requests).toHaveLength(2);
  });

  test("keeps the request body byte-identical across retries", async () => {
    server.push(jsonReply({}, 502), jsonReply({ app: { appId: APP_ID } }));

    await client().createApp({ name: "demo", tags: { env: "test" } });

    const first = JSON.parse(at(server.requests, 0).body) as JsonObject;
    const second = JSON.parse(at(server.requests, 1).body) as JsonObject;
    expect(second).toEqual(first);
    expect(first.name).toBe("demo");
  });

  test("keeps query parameters and path encoding across retries", async () => {
    server.push(jsonReply({}, 503), jsonReply({ branches: [] }));

    await client().listBranches(APP_ID, { maxResults: 2, nextToken: "t/1" });

    expect(at(server.requests, 0).search).toBe("?maxResults=2&nextToken=t%2F1");
    expect(at(server.requests, 1).search).toBe("?maxResults=2&nextToken=t%2F1");
    expect(at(server.requests, 1).path).toBe(`/apps/${APP_ID}/branches`);
  });

  test("re-sends the authorization header on every attempt", async () => {
    server.push(jsonReply({}, 503), jsonReply({ app: { appId: APP_ID } }));
    const auth = "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE";
    const api = new AmplifyClient({ baseUrl: server.url, headers: { Authorization: auth } });

    await api.getApp(APP_ID);

    expect(at(server.requests, 0).authorization).toBe(auth);
    expect(at(server.requests, 1).authorization).toBe(auth);
  });

  test("wraps a transport failure with the method and path", async () => {
    const api = new AmplifyClient({ baseUrl: "http://127.0.0.1:1", maxRetries: 1, timeoutMs: 2000 });

    await expect(api.getApp(APP_ID)).rejects.toThrow(/GET \/apps\/d1abcdefghijkl failed/);
  });

  test("resolves a burst of parallel requests against a stateful throttle", async () => {
    let seen = 0;
    server.setFallback(() => {
      seen += 1;
      return seen <= 3
        ? jsonReply({ message: "throttle" }, 429, { "Retry-After": "0" })
        : jsonReply({ apps: [] });
    });

    const results = await Promise.all(Array.from({ length: 5 }, () => client().listApps()));

    expect(results).toHaveLength(5);
    expect(server.requests).toHaveLength(8);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    server.setFallback(hangReply(400));

    await expect(client({ timeoutMs: 40, maxRetries: 0 }).getApp(APP_ID)).rejects.toThrow(/failed/);

    expect(server.requests).toHaveLength(1);
  });

  test("retries after a timeout and then succeeds", async () => {
    server.push(hangReply(400), jsonReply({ app: { appId: APP_ID } }));

    const res = await client({ timeoutMs: 40, maxRetries: 1 }).getApp(APP_ID);

    expect(res.app?.appId).toBe(APP_ID);
    expect(server.requests).toHaveLength(2);
  });

  test("honours an external abort signal on a hanging request", async () => {
    server.setFallback(hangReply(400));
    const controller = new AbortController();
    const api = client({ timeoutMs: 5000, maxRetries: 0 });
    const pending = api.getApp(APP_ID, { signal: controller.signal });

    setTimeout(() => controller.abort(), 10);

    await expect(pending).rejects.toThrow();
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("returns a malformed 200 body as raw text instead of throwing", async () => {
    server.push(rawReply('{"app": {"appId": '));

    const res: unknown = await client().getApp(APP_ID);

    expect(typeof res).toBe("string");
    expect(res as string).toContain('"appId"');
  });

  test("keeps a malformed error body as text on the AmplifyApiError", async () => {
    server.push(rawReply("upstream exploded{", 500));

    let caught: unknown;
    try {
      await client({ maxRetries: 0 }).getApp(APP_ID);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AmplifyApiError);
    expect((caught as AmplifyApiError).body).toBe("upstream exploded{");
    expect((caught as AmplifyApiError).status).toBe(500);
  });

  test("resolves an empty 204 to undefined", async () => {
    server.push({ kind: "empty", status: 204 });

    const res: unknown = await client().deleteApp(APP_ID);

    expect(res).toBeUndefined();
  });

  test("resolves an empty 200 body to undefined", async () => {
    server.push(rawReply(""));

    const res: unknown = await client().getApp(APP_ID);

    expect(res).toBeUndefined();
  });

  test("parses a JSON string body as JSON rather than treating it as malformed", async () => {
    server.push(rawReply('"hello"'));

    const res: unknown = await client().getApp(APP_ID);

    expect(res).toBe("hello");
  });

  test("returns arrays and nested structures unchanged", async () => {
    server.push(jsonReply([{ appId: APP_ID }, { appId: "d2" }]));

    const res = await client().listApps();

    expect(Array.isArray(res)).toBe(true);
    expect((res as unknown as Array<{ appId: string }>)[1]?.appId).toBe("d2");
  });
});
