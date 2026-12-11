import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { hangUntilAborted, jsonResponse, statefulFetch, type MockFetch } from "./chaos-harness";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";

function client(mock: MockFetch, extra: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({
    fetch: mock.fetch,
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    baseDelayMs: 1,
    ...extra,
  });
}

function categories(c: OrchidClient): Promise<unknown> {
  return c.listSiteDiagnosticCategories({ siteName: SITE_NAME });
}

function named(error: unknown): string {
  return error instanceof Error ? error.name : String(error);
}

describe("chaos: rate limits and transient outages", () => {
  test("429 with a fractional Retry-After backs off then succeeds", async () => {
    const mock = statefulFetch((call) =>
      call.index === 0
        ? jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0.01" })
        : jsonResponse({ value: [] })
    );
    await expect(categories(client(mock, { maxRetries: 2 }))).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("429 without Retry-After falls back to linear base delay", async () => {
    const mock = statefulFetch((call) =>
      call.index < 2 ? jsonResponse({ code: "TooManyRequests" }, 429) : jsonResponse({ value: [] })
    );
    await expect(categories(client(mock, { maxRetries: 2 }))).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(3);
  });

  test("429 with a non numeric Retry-After header still retries", async () => {
    const mock = statefulFetch((call) =>
      call.index === 0
        ? jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : jsonResponse({ value: [] })
    );
    await expect(categories(client(mock, { maxRetries: 1 }))).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("429 exhausts retries and surfaces ApiError with the parsed body", async () => {
    const mock = statefulFetch(() => jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0.01" }));
    const error = await categories(client(mock, { maxRetries: 1 })).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("502 then 503 then 504 then success retries each transient outage", async () => {
    const statuses = [502, 503, 504];
    const mock = statefulFetch((call) =>
      call.index < statuses.length
        ? jsonResponse({ code: "Gateway" }, statuses[call.index] ?? 502)
        : jsonResponse({ value: [] })
    );
    await expect(categories(client(mock, { maxRetries: 3 }))).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(4);
  });

  test("503 exhausts retries and reports the last status", async () => {
    const mock = statefulFetch(() => jsonResponse({ code: "ServiceUnavailable" }, 503));
    const error = await categories(client(mock, { maxRetries: 2 })).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("500 and 404 are not retried", async () => {
    const serverError = statefulFetch(() => jsonResponse({ code: "InternalServerError" }, 500));
    await expect(categories(client(serverError, { maxRetries: 3 }))).rejects.toThrow("HTTP 500");
    expect(serverError.calls).toHaveLength(1);

    const notFound = statefulFetch(() => jsonResponse({ code: "NotFound" }, 404));
    await expect(categories(client(notFound, { maxRetries: 3 }))).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("network failure is retried and then succeeds", async () => {
    const mock = statefulFetch((call) => {
      if (call.index === 0) {
        throw new Error("socket hang up");
      }
      return jsonResponse({ value: [] });
    });
    await expect(categories(client(mock, { maxRetries: 1 }))).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("network failure exhausts retries with the last error message", async () => {
    const mock = statefulFetch(() => {
      throw new Error("connection reset");
    });
    await expect(categories(client(mock, { maxRetries: 1 }))).rejects.toThrow("connection reset");
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const mock = statefulFetch((call) => hangUntilAborted(call));
    const error = await categories(client(mock, { timeoutMs: 10, maxRetries: 0 })).catch((err: unknown) => err);
    expect(named(error)).toBe("AbortError");
    expect(mock.calls).toHaveLength(1);
  });

  test("a timeout is retried and the next attempt can succeed", async () => {
    const mock = statefulFetch((call) => (call.index === 0 ? hangUntilAborted(call) : jsonResponse({ value: [] })));
    await expect(categories(client(mock, { timeoutMs: 10, maxRetries: 1 }))).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("the caller signal aborts an in-flight request without retrying", async () => {
    const controller = new AbortController();
    const mock = statefulFetch((call) => {
      setTimeout(() => controller.abort(), 5);
      return hangUntilAborted(call);
    });
    const error = await client(mock, { maxRetries: 2 })
      .listSiteDiagnosticCategories({ siteName: SITE_NAME }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(named(error)).toBe("AbortError");
    expect(mock.calls).toHaveLength(1);
  });

  test("an already aborted caller signal fails fast without any request", async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = statefulFetch((call) => hangUntilAborted(call));
    await expect(
      client(mock, { maxRetries: 3 }).listSiteDiagnosticCategories({ siteName: SITE_NAME }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    const mock = statefulFetch(() => new Response("{not-json", { status: 200 }));
    const error = await categories(client(mock, { maxRetries: 0 })).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const mock = statefulFetch(() => new Response("<html>bad gateway</html>", { status: 502 }));
    const error = await categories(client(mock, { maxRetries: 0 })).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const mock = statefulFetch(() => new Response(null, { status: 204 }));
    await expect(
      client(mock, { maxRetries: 0 }).executeSiteAnalysis({
        siteName: SITE_NAME,
        diagnosticCategory: CATEGORY,
        analysisName: "analysis-1",
      })
    ).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const mock = statefulFetch(() => new Response("", { status: 200 }));
    await expect(categories(client(mock, { maxRetries: 0 }))).resolves.toBeUndefined();
  });

  test("a truncated JSON body is treated as malformed", async () => {
    const mock = statefulFetch(() => new Response('{"value":[', { status: 200 }));
    await expect(categories(client(mock, { maxRetries: 0 }))).rejects.toThrow("Malformed JSON response");
  });
});
