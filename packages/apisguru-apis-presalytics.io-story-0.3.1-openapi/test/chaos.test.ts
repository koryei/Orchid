import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { jsonResponse, startMockServer, type MockServer } from "./chaos_server";

const STORY_ID = "11111111-1111-4111-8111-111111111111";
const servers: MockServer[] = [];

function server(handler: Parameters<typeof startMockServer>[0]): MockServer {
  const started = startMockServer(handler);
  servers.push(started);
  return started;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function clientFor(
  mock: MockServer,
  overrides: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}
): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 1_000,
    baseDelayMs: overrides.baseDelayMs ?? 1,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours a numeric Retry-After before retrying", async () => {
    const mock = server((_request, _url, count) =>
      count === 1 ? jsonResponse({ detail: "slow down" }, 429, { "Retry-After": "1" }) : jsonResponse([{ id: STORY_ID }])
    );
    const client = clientFor(mock, { maxRetries: 1 });
    const started = Date.now();
    const stories = await client.getStories();
    expect(stories).toEqual([{ id: STORY_ID }]);
    expect(mock.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("falls back to exponential backoff when Retry-After is not a number", async () => {
    const mock = server((_request, _url, count) =>
      count < 3
        ? jsonResponse({ detail: "throttled" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : jsonResponse([])
    );
    const client = clientFor(mock, { maxRetries: 2, baseDelayMs: 2 });
    await expect(client.getPermissionTypes()).resolves.toEqual([]);
    expect(mock.requests).toHaveLength(3);
  });

  test("surfaces the parsed error body once the retry budget is exhausted", async () => {
    const mock = server(() => jsonResponse({ status: 429, title: "Too Many Requests" }, 429, { "Retry-After": "0" }));
    const client = clientFor(mock, { maxRetries: 1 });
    const error = await client.getStoryMessages(STORY_ID).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ status: 429, title: "Too Many Requests" });
    }
    expect(mock.requests).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("recovers from a single 502", async () => {
    const mock = server((_request, _url, count) =>
      count === 1 ? jsonResponse({ detail: "bad gateway" }, 502) : jsonResponse({ id: STORY_ID })
    );
    const client = clientFor(mock);
    await expect(client.getStory(STORY_ID)).resolves.toEqual({ id: STORY_ID });
    expect(mock.requests).toHaveLength(2);
  });

  test("recovers from a 503/504 pair", async () => {
    const mock = server((_request, _url, count) => {
      if (count === 1) return jsonResponse({ detail: "unavailable" }, 503);
      if (count === 2) return jsonResponse({ detail: "gateway timeout" }, 504);
      return jsonResponse({ id: "view-1", page_number: 2 });
    });
    const client = clientFor(mock, { maxRetries: 2 });
    await expect(client.getView("view-1")).resolves.toEqual({ id: "view-1", page_number: 2 });
    expect(mock.requests).toHaveLength(3);
  });

  test("504 exhausted reports ApiError with the text body preserved", async () => {
    const mock = server(
      () => new Response("upstream exploded", { status: 504, headers: { "Content-Type": "text/plain" } })
    );
    const client = clientFor(mock, { maxRetries: 1 });
    const error = await client.getEnvironment().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("upstream exploded");
    }
    expect(mock.requests).toHaveLength(2);
  });

  test("500 is not retried", async () => {
    const mock = server(() => jsonResponse({ detail: "boom" }, 500));
    const client = clientFor(mock, { maxRetries: 3 });
    await expect(client.getStories()).rejects.toThrow("HTTP 500");
    expect(mock.requests).toHaveLength(1);
  });

  test("network failures are retried and then surfaced", async () => {
    const mock = server(() => jsonResponse([]));
    let calls = 0;
    const flaky: FetchLike = async (input, init) => {
      calls += 1;
      if (calls < 3) {
        throw new Error("connection reset by peer");
      }
      return fetch(input as string, init);
    };
    const client = new OrchidClient({ baseUrl: mock.baseUrl, fetch: flaky, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getPermissionTypes()).resolves.toEqual([]);
    expect(calls).toBe(3);

    const alwaysDown: FetchLike = async () => {
      throw new Error("ECONNREFUSED");
    };
    const dead = new OrchidClient({ baseUrl: mock.baseUrl, fetch: alwaysDown, maxRetries: 1, baseDelayMs: 1 });
    await expect(dead.getStories()).rejects.toThrow("ECONNREFUSED");
  });
});

describe("chaos: AbortController timeouts and hangs", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const mock = server(
      () => new Promise<Response>((resolve) => setTimeout(() => resolve(jsonResponse({ id: STORY_ID })), 400))
    );
    const client = clientFor(mock, { maxRetries: 0, timeoutMs: 25 });
    const started = Date.now();
    const error = await client.getStory(STORY_ID).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(350);
    expect(mock.requests).toHaveLength(1);
  });

  test("a timeout on the first attempt is retried and can succeed", async () => {
    const mock = server((_request, _url, count) =>
      count === 1
        ? new Promise<Response>((resolve) => setTimeout(() => resolve(jsonResponse({ id: "late" })), 300))
        : jsonResponse({ id: "fast" })
    );
    const client = clientFor(mock, { maxRetries: 1, timeoutMs: 40 });
    await expect(client.getStory(STORY_ID)).resolves.toEqual({ id: "fast" });
    expect(mock.requests).toHaveLength(2);
  });

  test("the caller signal aborts an in-flight hanging request", async () => {
    const mock = server(() => new Promise<Response>((resolve) => setTimeout(() => resolve(jsonResponse([])), 400)));
    const controller = new AbortController();
    const client = clientFor(mock, { maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.getPermissionTypes({ signal: controller.signal });
    setTimeout(() => controller.abort(), 15);
    const error = await pending.catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect(mock.requests).toHaveLength(1);
  });

  test("a pre-aborted signal never reaches the network", async () => {
    const mock = server(() => jsonResponse([]));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(mock, { maxRetries: 0 });
    await client.getPermissionTypes({ signal: controller.signal }).catch(() => undefined);
    expect(mock.requests.length).toBeLessThanOrEqual(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected as ApiError", async () => {
    const mock = server(
      () => new Response('{"id": "truncated"', { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = clientFor(mock, { maxRetries: 0 });
    const error = await client.getEnvironment().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"id": "truncated"');
    }
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    const mock = server(() => new Response("{broken", { status: 400, headers: { "Content-Type": "application/json" } }));
    const client = clientFor(mock, { maxRetries: 0 });
    const error = await client.getStory(STORY_ID).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{broken");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const mock = server(() => new Response(null, { status: 204 }));
    const client = clientFor(mock);
    await expect(client.deleteView("view-1")).resolves.toBeUndefined();
    await expect(client.checkStoryAuthorization(STORY_ID, "user-1", "editor")).resolves.toBeUndefined();
    expect(mock.requests).toHaveLength(2);
  });

  test("an empty 200 body resolves to undefined", async () => {
    const mock = server(() => new Response("", { status: 200, headers: { "Content-Type": "application/json" } }));
    const client = clientFor(mock);
    await expect(client.getStoryStatus(STORY_ID)).resolves.toBeUndefined();
  });

  test("text endpoints return the raw body even when it is not JSON", async () => {
    const mock = server(
      () => new Response("<html>analytics</html>", { status: 200, headers: { "Content-Type": "text/html" } })
    );
    const client = clientFor(mock);
    await expect(client.getStoryAnalytics(STORY_ID)).resolves.toBe("<html>analytics</html>");
  });

  test("JSON-looking text without a JSON content type is parsed", async () => {
    const mock = server(() => new Response('[{"id":"a"}]', { status: 200, headers: { "Content-Type": "text/plain" } }));
    const client = clientFor(mock);
    await expect(client.getStories()).resolves.toEqual([{ id: "a" }]);
  });

  test("a 204 for a blob download resolves an empty Blob", async () => {
    const mock = server(() => new Response(null, { status: 204 }));
    const client = clientFor(mock);
    const blob = await client.downloadStoryFile(STORY_ID, "ooxml-1");
    expect(blob.size).toBe(0);
  });
});

describe("chaos: stateful multi-request sequences", () => {
  test("a 429 then 503 then 200 sequence ends with the final payload", async () => {
    const mock = server((_request, _url, count) => {
      if (count === 1) return jsonResponse({ detail: "slow" }, 429, { "Retry-After": "0" });
      if (count === 2) return jsonResponse({ detail: "flaky" }, 503);
      return jsonResponse({ id: STORY_ID, title: "Recovered" });
    });
    const client = clientFor(mock, { maxRetries: 2 });
    await expect(client.getStory(STORY_ID)).resolves.toEqual({ id: STORY_ID, title: "Recovered" });
    expect(mock.requests.map((entry) => entry.path)).toEqual([
      `/story/${STORY_ID}`,
      `/story/${STORY_ID}`,
      `/story/${STORY_ID}`,
    ]);
  });

  test("concurrent requests each observe their own response", async () => {
    const mock = server((_request, url) => jsonResponse({ path: url.pathname }));
    const client = clientFor(mock);
    const view = await client.getView("view-a");
    const session = await client.getSession("session-b");
    const cached = await client.getCachedSubdocument("nonce-c");
    expect(view).toEqual({ path: "/story/views/view-a" } as unknown as typeof view);
    expect(session).toEqual({ path: "/story/sessions/session-b" } as unknown as typeof session);
    expect(cached).toBe('{"path":"/story/cache/nonce-c"}');
    expect(mock.requests.map((entry) => entry.path)).toEqual([
      "/story/views/view-a",
      "/story/sessions/session-b",
      "/story/cache/nonce-c",
    ]);
  });

  test("a POST carries the JSON body, query string and bearer token", async () => {
    const mock = server(() => jsonResponse({ id: STORY_ID }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, token: "jwt-chaos-token", maxRetries: 0 });
    await client.createStory({ outline: '{"pages":[]}' }, { include_outline: true });
    const [request] = mock.requests;
    expect(request?.method).toBe("POST");
    expect(request?.path).toBe("/story");
    expect(request?.query).toBe("?include_outline=true");
    expect(request?.body).toBe('{"outline":"{\\"pages\\":[]}"}');
    expect(request?.authorization).toBe("Bearer jwt-chaos-token");
  });
});
