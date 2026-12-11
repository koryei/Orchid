import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { SERVICE_PARAMS, TAG_COLLECTION, TAG_CONTRACT, TAG_PARAMS } from "./fixtures";
import {
  emptyResponse,
  jsonResponse,
  startMock,
  textResponse,
  truncatedStream,
  type MockHandle,
} from "./chaos-mock";

const handles: MockHandle[] = [];

afterEach(async () => {
  for (const handle of handles.splice(0)) {
    await handle.stop();
  }
});

function serve(handler: Parameters<typeof startMock>[0]): MockHandle {
  const handle = startMock(handler);
  handles.push(handle);
  return handle;
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is retried until the quota window reopens", async () => {
    const mock = serve((_request, state) =>
      state.requests === 1
        ? jsonResponse({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "1" })
        : jsonResponse(TAG_CONTRACT)
    );
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2, timeoutMs: 5_000 });
    const started = Date.now();
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
    expect(mock.requests).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(950);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    const mock = serve((_request, state) =>
      state.requests === 1 ? jsonResponse({ code: "TooManyRequests" }, 429) : jsonResponse(TAG_CONTRACT)
    );
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 5, maxRetries: 1 });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
    expect(mock.requests).toBe(2);
  });

  test("exhausted 429 retries surface the ApiError status and body", async () => {
    const mock = serve(() => jsonResponse({ code: "TooManyRequests", message: "quota" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "quota" });
    }
    expect(mock.requests).toBe(3);
  });

  test("502 transient gateway failure is retried and then succeeds", async () => {
    const mock = serve((_request, state) =>
      state.requests === 1 ? textResponse("bad gateway", 502) : jsonResponse(TAG_CONTRACT)
    );
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
    expect(mock.requests).toBe(2);
  });

  test("503 and 504 are retried as a transient outage sequence", async () => {
    const mock = serve((_request, state) => {
      if (state.requests === 1) {
        return jsonResponse({ code: "ServiceUnavailable" }, 503);
      }
      if (state.requests === 2) {
        return jsonResponse({ code: "GatewayTimeout" }, 504);
      }
      return jsonResponse(TAG_COLLECTION);
    });
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.tagListByService(SERVICE_PARAMS)).resolves.toEqual(TAG_COLLECTION);
    expect(mock.requests).toBe(3);
  });

  test("a 500 response is never retried", async () => {
    const mock = serve(() => jsonResponse({ code: "InternalServerError" }, 500));
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("HTTP 500");
    expect(mock.requests).toBe(1);
  });

  test("network errors are retried and reported once retries run out", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = () => {
      calls += 1;
      return Promise.reject(new Error("connection reset"));
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("connection reset");
    expect(calls).toBe(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging server", async () => {
    const mock = serve(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return jsonResponse(TAG_CONTRACT);
    });
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 40, maxRetries: 0 });
    const started = Date.now();
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(error instanceof ApiError).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a caller signal aborts an in-flight request", async () => {
    const mock = serve(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return jsonResponse(TAG_CONTRACT);
    });
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 10_000, maxRetries: 0 });
    const pending = client.tagGet(TAG_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow("aborted");
  });

  test("an already aborted signal fails without a successful response", async () => {
    const mock = serve(() => jsonResponse(TAG_CONTRACT));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const mock = serve(() => textResponse('{"value": [', 200));
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("truncated streamed JSON chunks are rejected", async () => {
    const mock = serve(() => truncatedStream(['{"value": [', '{"id": "tag1"', ","]));
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text as the body", async () => {
    const mock = serve(() => textResponse("<html>bad gateway</html>", 400));
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const mock = serve(() => emptyResponse(204));
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.tagDelete(TAG_PARAMS, "*")).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const mock = serve(() => emptyResponse(200));
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toBeUndefined();
  });

  test("a HEAD entity-state response ignores the body and returns undefined", async () => {
    const mock = serve(() => new Response("", { status: 200, headers: { ETag: 'W/"1"' } }));
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.tagGetEntityState(TAG_PARAMS)).resolves.toBeUndefined();
  });

  test("a JSON null body is returned as null rather than dropped", async () => {
    const mock = serve(() => jsonResponse(null));
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toBeNull();
  });
});
