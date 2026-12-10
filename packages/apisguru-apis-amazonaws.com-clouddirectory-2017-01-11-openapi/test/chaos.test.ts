/**
 * Stateful chaos mock HTTP tests: throttling, transient outages, timeouts,
 * malformed payloads, empty bodies and abort propagation.
 */
import { describe, expect, test } from "bun:test";
import { CloudDirectoryApiError, CloudDirectoryClient } from "../src/index";
import { DIRECTORY_ARN, hangingFetch, jsonResponse, mockFetch, rejection } from "./helpers";

function clientWith(
  fetchImpl: typeof globalThis.fetch,
  overrides: { maxRetries?: number; timeoutMs?: number } = {}
): CloudDirectoryClient {
  return new CloudDirectoryClient({
    baseUrl: "https://example.test",
    fetch: fetchImpl,
    retryBaseDelayMs: 1,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 1000,
  });
}

describe("429 throttling", () => {
  test("retries after Retry-After and then succeeds", async () => {
    const mock = mockFetch((request) =>
      request.attempt === 1
        ? jsonResponse({ message: "Rate exceeded" }, 429, { "Retry-After": "0" })
        : jsonResponse({ Directories: [{ Name: "example" }] })
    );
    const client = clientWith(mock.fetch);
    const result = await client.listDirectories({});
    expect(result.Directories).toEqual([{ Name: "example" }]);
    expect(mock.requests.length).toBe(2);
  });

  test("gives up after maxRetries and surfaces the throttling error", async () => {
    const mock = mockFetch(() =>
      jsonResponse({ message: "Rate exceeded" }, 429, { "Retry-After": "0" })
    );
    const client = clientWith(mock.fetch, { maxRetries: 2 });
    const error = await rejection(client.listDirectories({}));
    expect(error).toBeInstanceOf(CloudDirectoryApiError);
    expect((error as CloudDirectoryApiError).status).toBe(429);
    expect(mock.requests.length).toBe(3);
  });

  test("honours a jittered Retry-After by waiting at least that long", async () => {
    const mock = mockFetch((request) =>
      request.attempt === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0.05" })
        : jsonResponse({ SchemaArns: [] })
    );
    const client = clientWith(mock.fetch);
    const started = Date.now();
    await client.listDevelopmentSchemaArns({});
    expect(Date.now() - started).toBeGreaterThanOrEqual(45);
  });

  test("falls back to exponential backoff when Retry-After is malformed", async () => {
    const mock = mockFetch((request) =>
      request.attempt < 3
        ? jsonResponse({ message: "throttle" }, 429, { "Retry-After": "later" })
        : jsonResponse({ SchemaArns: ["arn:aws:clouddirectory:us-east-1:1:schema/1.0"] })
    );
    const client = clientWith(mock.fetch, { maxRetries: 3 });
    const result = await client.listPublishedSchemaArns({});
    expect(result.SchemaArns?.length).toBe(1);
    expect(mock.requests.length).toBe(3);
  });
});

describe("transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      const mock = mockFetch((request) =>
        request.attempt < 3
          ? jsonResponse({ message: "upstream unavailable" }, status)
          : jsonResponse({ Directories: [] })
      );
      const client = clientWith(mock.fetch, { maxRetries: 3 });
      const result = await client.listDirectories({});
      expect(result.Directories).toEqual([]);
      expect(mock.requests.length).toBe(3);
    });
  }

  test("retries a 500 and then reports the final failure", async () => {
    const mock = mockFetch(() => jsonResponse({ message: "boom" }, 500));
    const client = clientWith(mock.fetch, { maxRetries: 1 });
    const error = await rejection(client.listDirectories({}));
    expect((error as CloudDirectoryApiError).status).toBe(500);
    expect(mock.requests.length).toBe(2);
  });

  test("does not retry a non-retryable 400", async () => {
    const mock = mockFetch(() => jsonResponse({ message: "validation" }, 400));
    const client = clientWith(mock.fetch, { maxRetries: 3 });
    const error = await rejection(client.listDirectories({}));
    expect((error as CloudDirectoryApiError).status).toBe(400);
    expect(mock.requests.length).toBe(1);
  });

  test("retries network errors and then succeeds", async () => {
    let calls = 0;
    const respond = async (): Promise<Response> => {
      calls += 1;
      if (calls < 3) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse({ Directories: [] });
    };
    const client = clientWith(respond as unknown as typeof globalThis.fetch, { maxRetries: 3 });
    const result = await client.listDirectories({});
    expect(result.Directories).toEqual([]);
    expect(calls).toBe(3);
  });

  test("rethrows the last network error when retries are exhausted", async () => {
    const respond = async (): Promise<Response> => {
      throw new TypeError("socket hang up");
    };
    const client = clientWith(respond as unknown as typeof globalThis.fetch, { maxRetries: 1 });
    const error = await rejection(client.listDirectories({}));
    expect(error.message).toBe("socket hang up");
  });
});

describe("timeouts and aborts", () => {
  test("AbortController timeout aborts a hung request", async () => {
    const client = clientWith(hangingFetch(), { maxRetries: 0, timeoutMs: 10 });
    const error = await rejection(client.listDirectories({}));
    expect(error.name).toBe("AbortError");
  });

  test("an external abort is not retried", async () => {
    const controller = new AbortController();
    const mock = mockFetch(async () => {
      controller.abort();
      throw new DOMException("The operation was aborted.", "AbortError");
    });
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      maxRetries: 3,
      retryBaseDelayMs: 1,
      signal: controller.signal,
    });
    const error = await rejection(client.listDirectories({}));
    expect(error.name).toBe("AbortError");
    expect(mock.requests.length).toBe(1);
  });

  test("an already-aborted signal rejects before any request is sent", async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = mockFetch(() => jsonResponse({}));
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      signal: controller.signal,
    });
    const error = await rejection(client.listDirectories({}));
    expect(error.name).toBe("AbortError");
    expect(mock.requests.length).toBe(0);
  });

  test("per-call abort signal is honoured for a single request", async () => {
    const controller = new AbortController();
    const mock = mockFetch(async () => {
      controller.abort();
      throw new DOMException("The operation was aborted.", "AbortError");
    });
    const client = clientWith(mock.fetch, { maxRetries: 2 });
    const error = await rejection(client.listDirectories({}, { signal: controller.signal }));
    expect(error.name).toBe("AbortError");
    expect(mock.requests.length).toBe(1);
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON is returned as raw text instead of throwing", async () => {
    const mock = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = clientWith(mock.fetch);
    const result: unknown = await client.listDirectories({});
    expect(result).toBe("{not json");
  });

  test("malformed JSON error bodies keep the raw text in the typed error", async () => {
    const mock = mockFetch(() => new Response("<html>oops</html>", { status: 404 }));
    const client = clientWith(mock.fetch);
    const error = await rejection(client.listDirectories({}));
    expect(error).toBeInstanceOf(CloudDirectoryApiError);
    expect((error as CloudDirectoryApiError).body).toBe("<html>oops</html>");
  });

  test("204 No Content resolves to undefined", async () => {
    const mock = mockFetch(() => new Response(null, { status: 204 }));
    const client = clientWith(mock.fetch);
    const result: unknown = await client.listDirectories({});
    expect(result).toBeUndefined();
  });

  test("truncated JSON stream chunk surfaces as a raw text body", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"Directories": ['));
        controller.close();
      },
    });
    const mock = mockFetch(() => new Response(stream, { status: 200 }));
    const client = clientWith(mock.fetch);
    const result: unknown = await client.listDirectories({});
    expect(result).toBe('{"Directories": [');
  });

  test("empty 200 body resolves to undefined without retrying", async () => {
    const mock = mockFetch(() => new Response("", { status: 200 }));
    const client = clientWith(mock.fetch);
    const result: unknown = await client.listDirectories({});
    expect(result).toBeUndefined();
    expect(mock.requests.length).toBe(1);
  });
});

describe("request shape under chaos", () => {
  test("every retry replays the same method, URL and body", async () => {
    const mock = mockFetch((request) =>
      request.attempt < 3
        ? jsonResponse({ message: "retry" }, 503)
        : jsonResponse({ Children: {} })
    );
    const client = clientWith(mock.fetch, { maxRetries: 3 });
    await client.listObjectChildren(
      { ObjectReference: { Selector: "/root" }, MaxResults: 2 },
      { directoryArn: DIRECTORY_ARN }
    );
    const [first, second, third] = mock.requests;
    expect(second?.url).toBe(first?.url ?? "");
    expect(third?.url).toBe(first?.url ?? "");
    expect(second?.body).toBe(first?.body ?? "");
    expect(third?.method).toBe("POST");
    expect(third?.headers.get("x-amz-data-partition")).toBe(DIRECTORY_ARN);
  });

  test("CRLF and traversal selectors stay inside the JSON body", async () => {
    const mock = mockFetch(() => jsonResponse({ Children: {} }));
    const client = clientWith(mock.fetch);
    const selector = "/root/../../etc\r\nX-Injected: 1";
    await client.listObjectChildren(
      { ObjectReference: { Selector: selector } },
      { directoryArn: DIRECTORY_ARN }
    );
    const request = mock.requests[0];
    expect(request?.headers.get("X-Injected")).toBeNull();
    expect(new URL(request?.url ?? "").pathname).toBe(
      "/amazonclouddirectory/2017-01-11/object/children"
    );
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ ObjectReference: { Selector: selector } });
  });
});
