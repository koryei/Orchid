import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, RequestTimeoutError, SDK_ENDPOINTS } from "../src/index";
import { emptyReply, jsonReply, startMock, stopAllMocks, textReply } from "./mock-server";

afterEach(() => {
  stopAllMocks();
});

function clientFor(baseUrl: string, overrides: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    maxRetries: 0,
    baseDelayMs: 5,
    maxRetryDelayMs: 200,
    timeoutMs: 1_000,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting with Retry-After backoff", () => {
  test("retries after Retry-After and then succeeds", async () => {
    const mock = startMock((_request, index) =>
      index === 0
        ? jsonReply({ response_code: "THROTTLED" }, 429, { "Retry-After": "0" })
        : jsonReply({ response_code: "SUCCESS" })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 2 });

    const result = await client.call("GET", "/sms/receipts");

    expect(result).toEqual({ response_code: "SUCCESS" });
    expect(mock.requests).toHaveLength(2);
  });

  test("honours a positive Retry-After by waiting before the retry", async () => {
    const mock = startMock((_request, index) =>
      index === 0
        ? jsonReply({ response_code: "THROTTLED" }, 429, { "Retry-After": "1" })
        : jsonReply({ response_code: "SUCCESS" })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 1, maxRetryDelayMs: 120 });

    const started = performance.now();
    await client.call("GET", "/account");
    const elapsed = performance.now() - started;

    expect(elapsed).toBeGreaterThanOrEqual(100);
    expect(mock.requests).toHaveLength(2);
  });

  test("caps a huge Retry-After at maxRetryDelayMs", async () => {
    const mock = startMock((_request, index) =>
      index === 0
        ? jsonReply({ response_code: "THROTTLED" }, 429, { "Retry-After": "3600" })
        : jsonReply({ response_code: "SUCCESS" })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 1, maxRetryDelayMs: 40 });

    const started = performance.now();
    await client.call("GET", "/account");
    const elapsed = performance.now() - started;

    expect(elapsed).toBeLessThan(1_000);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("an HTTP-date Retry-After in the past retries immediately", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const mock = startMock((_request, index) =>
      index === 0 ? jsonReply({}, 429, { "Retry-After": past }) : jsonReply({ ok: true })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 1 });

    const result = await client.call("GET", "/account");

    expect(result).toEqual({ ok: true });
    expect(mock.requests).toHaveLength(2);
  });

  test("surfaces the 429 as ApiError once retries are exhausted", async () => {
    const mock = startMock(() => jsonReply({ response_code: "THROTTLED" }, 429, { "Retry-After": "0" }));
    const client = clientFor(mock.baseUrl, { maxRetries: 2 });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(mock.requests).toHaveLength(3);
  });

  test("a malformed Retry-After falls back to linear backoff", async () => {
    const mock = startMock((_request, index) =>
      index === 0 ? jsonReply({}, 429, { "Retry-After": "soon" }) : jsonReply({ ok: true })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 1, baseDelayMs: 5 });

    const result = await client.call("GET", "/account");

    expect(result).toEqual({ ok: true });
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries each transient status and recovers", async () => {
    const statuses = [502, 503, 504];
    const mock = startMock((_request, index) =>
      index < statuses.length
        ? textReply("upstream down", statuses[index] ?? 503)
        : jsonReply({ recovered: true })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 3 });

    const result = await client.call("GET", "/sms/history");

    expect(result).toEqual({ recovered: true });
    expect(mock.requests).toHaveLength(4);
  });

  test("retries replay the same method and JSON body", async () => {
    const mock = startMock((_request, index) =>
      index === 0 ? textReply("bad gateway", 502) : jsonReply({ message_id: "abc" })
    );
    const client = clientFor(mock.baseUrl, { maxRetries: 1 });
    const body = { messages: [{ to: "+61411111111", body: "hello" }] };

    await client.call("POST", "/sms/send", { body });

    expect(mock.requests).toHaveLength(2);
    expect(mock.requests[1]?.method).toBe("POST");
    expect(JSON.parse(mock.requests[1]?.body ?? "{}")).toEqual(body);
  });

  test("a persistent outage throws ApiError with the final status", async () => {
    const mock = startMock(() => textReply("service unavailable", 503));
    const client = clientFor(mock.baseUrl, { maxRetries: 1 });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).body).toBe("service unavailable");
    expect(mock.requests).toHaveLength(2);
  });

  test("non-retryable server errors surface immediately", async () => {
    const mock = startMock(() => textReply("boom", 500));
    const client = clientFor(mock.baseUrl, { maxRetries: 3 });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
    expect(mock.requests).toHaveLength(1);
  });

  test("a dropped network connection is retried", async () => {
    let calls = 0;
    const flaky = async (): Promise<Response> => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("connection reset");
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const client = new OrchidClient({
      baseUrl: "https://rest.clicksend.com/v3",
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: flaky,
    });

    const result = await client.call("GET", "/account");

    expect(result).toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  test("a dropped connection with no retries left rethrows the transport error", async () => {
    const failing = async (): Promise<Response> => {
      throw new TypeError("connection reset");
    };
    const client = new OrchidClient({
      baseUrl: "https://rest.clicksend.com/v3",
      maxRetries: 0,
      fetch: failing,
    });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(TypeError);
    expect((error as Error).message).toMatch(/connection reset/);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging server raises RequestTimeoutError with the configured budget", async () => {
    const mock = startMock(() => ({ hang: true }));
    const client = clientFor(mock.baseUrl, { timeoutMs: 40 });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(RequestTimeoutError);
    expect((error as RequestTimeoutError).timeoutMs).toBe(40);
    expect((error as RequestTimeoutError).name).toBe("AbortError");
    expect(mock.requests).toHaveLength(1);
  });

  test("a timeout is retried while attempts remain", async () => {
    const mock = startMock(() => ({ hang: true }));
    const client = clientFor(mock.baseUrl, { timeoutMs: 30, maxRetries: 1, baseDelayMs: 1 });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(RequestTimeoutError);
    expect(mock.requests).toHaveLength(2);
  });

  test("a caller abort during a hang raises a plain AbortError, not a timeout", async () => {
    const mock = startMock(() => ({ hang: true }));
    const client = clientFor(mock.baseUrl, { timeoutMs: 5_000 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);

    const error = await client
      .request("GET", "/account", {}, undefined, { signal: controller.signal })
      .catch((caught: unknown) => caught);

    expect(error).not.toBeInstanceOf(RequestTimeoutError);
    expect((error as Error).name).toBe("AbortError");
  });

  test("an already-aborted signal never reaches the network", async () => {
    const mock = startMock(() => jsonReply({ ok: true }));
    const client = clientFor(mock.baseUrl);
    const controller = new AbortController();
    controller.abort();

    const error = await client
      .request("GET", "/account", {}, undefined, { signal: controller.signal })
      .catch((caught: unknown) => caught);

    expect((error as Error).name).toBe("AbortError");
    expect(mock.requests).toHaveLength(0);
  });

  test("a slow but in-budget response still succeeds", async () => {
    const mock = startMock(() => ({ ...jsonReply({ slow: true }), delayMs: 20 }));
    const client = clientFor(mock.baseUrl, { timeoutMs: 500 });

    const result = await client.call("GET", "/account");

    expect(result).toEqual({ slow: true });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected as ApiError", async () => {
    const mock = startMock(() => textReply("{not: json", 200, { "Content-Type": "application/json" }));
    const client = clientFor(mock.baseUrl);

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toMatch(/Malformed JSON/);
    expect((error as ApiError).body).toBe("{not: json");
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    const mock = startMock(() => textReply("<html>bad gateway</html>", 502));
    const client = clientFor(mock.baseUrl);

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(502);
    expect((error as ApiError).body).toBe("<html>bad gateway</html>");
  });

  test("an empty 204 resolves to undefined", async () => {
    const mock = startMock(() => emptyReply(204));
    const client = clientFor(mock.baseUrl);

    const result = await client.call("DELETE", "/lists/{list_id}", { pathParams: { list_id: 7 } });

    expect(result).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const mock = startMock(() => ({ status: 200, body: "" }));
    const client = clientFor(mock.baseUrl);

    const result = await client.call("PUT", "/sms/receipts-read");

    expect(result).toBeUndefined();
  });

  test("a JSON null body is preserved", async () => {
    const mock = startMock(() => textReply("null", 200));
    const client = clientFor(mock.baseUrl);

    const result = await client.call("GET", "/account");

    expect(result).toBeNull();
  });

  test("a truncated JSON object is treated as malformed", async () => {
    const mock = startMock(() => textReply('{"data":[1,2', 200));
    const client = clientFor(mock.baseUrl);

    const error = await client.call("GET", "/sms/receipts").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });

  test("a GET with a body argument does not send a payload", async () => {
    const mock = startMock(() => jsonReply({ ok: true }));
    const client = clientFor(mock.baseUrl);

    await client.call("GET", "/account", { body: { ignored: true } });

    expect(mock.requests[0]?.body).toBe("");
    expect(mock.requests[0]?.headers.get("content-type")).toBeNull();
  });

  test("the full endpoint manifest dispatches through the generic request path", async () => {
    const mock = startMock(() => jsonReply({ ok: true }));
    const client = clientFor(mock.baseUrl);
    const sample = SDK_ENDPOINTS.slice(0, 12);
    for (const endpoint of sample) {
      const placeholders = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map((match) =>
        (match[1] ?? "").split("?")[0] ?? ""
      );
      const pathParams: Record<string, string> = {};
      for (const name of placeholders) {
        pathParams[name] = "1";
      }
      await client.call(endpoint.method, endpoint.path, { pathParams, query: { page: 1 } });
    }
    expect(mock.requests).toHaveLength(sample.length);
  });
});
