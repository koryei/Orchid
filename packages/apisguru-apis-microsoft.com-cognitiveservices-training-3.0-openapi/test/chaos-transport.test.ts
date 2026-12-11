import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import {
  delayedResponse,
  emptyResponse,
  jsonResponse,
  startMock,
  textResponse,
  truncatedStreamResponse,
  type MockServer,
} from "./mock-server";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";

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

function client(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2, ...options });
}

/** Settle a promise into a tagged outcome so a test can assert on either branch. */
async function settle(promise: Promise<unknown>): Promise<{ status: "resolved" | "rejected"; detail: string }> {
  try {
    const value = await promise;
    return { status: "resolved", detail: JSON.stringify(value) ?? "undefined" };
  } catch (error) {
    return { status: "rejected", detail: error instanceof Error ? error.message : String(error) };
  }
}

describe("chaos: rate limiting", () => {
  test("429 + Retry-After is retried and the retry succeeds", async () => {
    mock.enqueue(
      () => jsonResponse({ code: "RateLimitExceeded" }, 429, { "Retry-After": "0.02" }),
      () => jsonResponse([{ id: PROJECT_ID }])
    );
    const result = await client().getProjects();
    expect(result).toEqual([{ id: PROJECT_ID }]);
    expect(mock.hits).toHaveLength(2);
  });

  test("429 waits at least the Retry-After delay before retrying", async () => {
    mock.enqueue(
      () => jsonResponse({}, 429, { "Retry-After": "0.06" }),
      () => jsonResponse([])
    );
    const started = Date.now();
    await client().getProjects();
    expect(Date.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("repeated 429 responses exhaust retries and surface ApiError 429", async () => {
    mock.setFallback(() => jsonResponse({ code: "RateLimitExceeded", message: "slow down" }, 429));
    const error = await client({ maxRetries: 2 })
      .getDomains()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "RateLimitExceeded", message: "slow down" });
    }
    expect(mock.hits).toHaveLength(3);
  });

  test("a non numeric Retry-After falls back to the exponential base delay", async () => {
    mock.enqueue(
      () => jsonResponse({}, 429, { "Retry-After": "later" }),
      () => jsonResponse({ ok: true })
    );
    await expect(client().getDomains()).resolves.toEqual({ ok: true });
    expect(mock.hits).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried", async () => {
    mock.enqueue(
      () => jsonResponse({ code: "BadGateway" }, 502),
      () => jsonResponse({ id: PROJECT_ID })
    );
    await expect(client().getProject(PROJECT_ID)).resolves.toEqual({ id: PROJECT_ID });
    expect(mock.hits).toHaveLength(2);
  });

  test("503 is retried until it succeeds", async () => {
    mock.enqueue(
      () => jsonResponse({ code: "Unavailable" }, 503),
      () => jsonResponse({ code: "Unavailable" }, 503),
      () => jsonResponse([{ id: ITERATION_ID }])
    );
    await expect(client().getIterations(PROJECT_ID)).resolves.toEqual([{ id: ITERATION_ID }]);
    expect(mock.hits).toHaveLength(3);
  });

  test("504 exhausts retries and reports the status", async () => {
    mock.setFallback(() => textResponse("gateway timeout", 504));
    const error = await client({ maxRetries: 1 })
      .getTags(PROJECT_ID)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("gateway timeout");
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("network failures are retried and then rethrown", async () => {
    let calls = 0;
    const flaky = client({
      maxRetries: 1,
      fetch: async (input, init) => {
        calls += 1;
        if (calls === 1) {
          throw new Error("ECONNRESET");
        }
        return fetch(input, init);
      },
    });
    mock.setFallback(() => jsonResponse({ ok: true }));
    await expect(flaky.getDomains()).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  test("client errors are never retried", async () => {
    mock.setFallback(() => jsonResponse({ code: "BadRequest" }, 400));
    await expect(client({ maxRetries: 3 }).getDomains()).rejects.toThrow("HTTP 400");
    expect(mock.hits).toHaveLength(1);
    mock.reset();
    mock.setFallback(() => jsonResponse({ code: "NotFound" }, 404));
    await expect(client({ maxRetries: 3 }).getProject(PROJECT_ID)).rejects.toThrow("HTTP 404");
    expect(mock.hits).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout rejects a hanging request", async () => {
    mock.enqueue(() => delayedResponse(300, { late: true }));
    const error = await client({ timeoutMs: 25, maxRetries: 0 })
      .getDomains()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).toMatch(/abort/i);
  });

  test("a timeout on the first attempt is retried and the retry wins", async () => {
    mock.enqueue(
      () => delayedResponse(300, { late: true }),
      () => jsonResponse({ ok: true })
    );
    const result = await client({ timeoutMs: 25, maxRetries: 1 }).getDomains();
    expect(result).toEqual({ ok: true });
    expect(mock.hits).toHaveLength(2);
  });

  test("the caller signal aborts an in-flight request", async () => {
    mock.enqueue(() => delayedResponse(300, { late: true }));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error = await client({ maxRetries: 0 })
      .getDomains({ signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    mock.enqueue(() => textResponse('{"id": ', 200));
    await expect(client({ maxRetries: 0 }).getDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("a truncated JSON document is rejected", async () => {
    mock.enqueue(() => textResponse('[{"id":"a"},{"id":', 200));
    const outcome = await settle(client({ maxRetries: 0 }).getDomains());
    expect(outcome.status).toBe("rejected");
    expect(outcome.detail).toContain("Malformed JSON response");
  });

  test("a whitespace-only body is rejected", async () => {
    mock.enqueue(() => textResponse("   ", 200));
    await expect(client({ maxRetries: 0 }).getDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response is kept as raw text", async () => {
    mock.enqueue(() => textResponse("<html>oops</html>", 500));
    const error = await client({ maxRetries: 0 })
      .getDomains()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("a truncated response stream never resolves as success", async () => {
    const sdk = client({ maxRetries: 0, fetch: async () => truncatedStreamResponse() });
    const outcome = await settle(sdk.getDomains());
    expect(outcome.status).toBe("rejected");
  });

  test("204 No Content resolves to undefined", async () => {
    mock.enqueue(() => emptyResponse(204), () => emptyResponse(204));
    const sdk = client();
    await expect(sdk.deleteProject(PROJECT_ID)).resolves.toBeUndefined();
    await expect(sdk.deleteTag(PROJECT_ID, ITERATION_ID)).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    mock.enqueue(() => textResponse("", 200));
    await expect(client().getDomains()).resolves.toBeUndefined();
  });
});

describe("chaos: request hardening", () => {
  test("path traversal values never reach the network", async () => {
    const sdk = client();
    await expect(sdk.getProject("../domains")).rejects.toThrow("path traversal");
    await expect(sdk.getProject("a/b")).rejects.toThrow("path traversal");
    expect(mock.hits).toHaveLength(0);
  });

  test("CRLF header injection is rejected before the request", async () => {
    const sdk = client({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(sdk.getDomains()).rejects.toThrow("CRLF");
    expect(mock.hits).toHaveLength(0);
  });

  test("the Training-Key header is sent on every attempt", async () => {
    mock.enqueue(
      () => jsonResponse({}, 503),
      () => jsonResponse({ ok: true })
    );
    await client({ apiKey: "key-123" }).getDomains();
    expect(mock.hits.map((hit) => hit.headers.get("Training-Key"))).toEqual(["key-123", "key-123"]);
  });

  test("concurrent requests each retry independently", async () => {
    const attempts = new Map<string, number>();
    mock.setFallback((hit) => {
      const seen = (attempts.get(hit.path) ?? 0) + 1;
      attempts.set(hit.path, seen);
      return seen === 1 ? jsonResponse({}, 503) : jsonResponse({ path: hit.path });
    });
    const sdk = client({ maxRetries: 1 });
    const results = await Promise.all([sdk.getDomains(), sdk.getProjects(), sdk.getTags(PROJECT_ID)]);
    expect(results).toEqual([
      { path: "/customvision/v3.0/training/domains" },
      { path: "/customvision/v3.0/training/projects" },
      { path: `/customvision/v3.0/training/projects/${PROJECT_ID}/tags` },
    ]);
    expect(mock.hits).toHaveLength(6);
  });

  test("query parameters are comma joined and repeated per call", async () => {
    mock.setFallback(() => jsonResponse([]));
    const sdk = client();
    await sdk.getTaggedImages(PROJECT_ID, { tagIds: ["a", "b"], take: 5 });
    await sdk.getUntaggedImages(PROJECT_ID, { take: 5 });
    expect(mock.hits[0]?.query.get("tagIds")).toBe("a,b");
    expect(mock.hits[0]?.query.get("take")).toBe("5");
    expect(mock.hits[1]?.query.has("tagIds")).toBe(false);
  });
});
