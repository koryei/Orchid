/**
 * Chaos suite part 1: transport-level failure modes exercised against a real
 * local Bun HTTP server whose behaviour changes per request.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { AppSyncApiError, AppSyncClient, type AppSyncClientConfig } from "../src/client";
import { jsonResponse, startMock, textResponse, type MockResponder, type MockServer } from "./mock-server";

let active: MockServer[] = [];

function mock(responder: MockResponder): MockServer {
  const server = startMock(responder);
  active.push(server);
  return server;
}

function clientFor(server: MockServer, overrides: Partial<AppSyncClientConfig> = {}): AppSyncClient {
  return new AppSyncClient({ baseUrl: server.origin, maxRetries: 2, timeoutMs: 500, ...overrides });
}

function asFetch(fn: (url: string, init?: RequestInit) => Promise<Response>): typeof globalThis.fetch {
  return fn as unknown as typeof globalThis.fetch;
}

function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Never settles: only a timeout or abort can end this request.
  });
}

afterEach(() => {
  for (const server of active) {
    server.stop();
  }
  active = [];
});

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const server = mock((_req, index) =>
      index === 0
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ graphqlApi: { apiId: "abc" } })
    );
    const client = clientFor(server);

    const res = await client.getGraphqlApi("abc");

    expect(res.graphqlApi).toEqual({ apiId: "abc" });
    expect(server.requests).toHaveLength(2);
  });

  test("429 without Retry-After still backs off and retries", async () => {
    const server = mock((_req, index) =>
      index < 2 ? jsonResponse({ message: "throttled" }, 429) : jsonResponse({ ok: true })
    );
    const client = clientFor(server);

    const res = await client.getGraphqlApi("abc");

    expect(res.ok).toBe(true);
    expect(server.requests).toHaveLength(3);
  });

  test("exhausted 429 retries surface the status and Retry-After", async () => {
    const server = mock(() => jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const client = clientFor(server, { maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getGraphqlApi("abc");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppSyncApiError);
    const apiError = caught as AppSyncApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.retryAfter).toBe("0");
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 then 503 then 504 then success retries through every outage", async () => {
    const statuses = [502, 503, 504];
    const server = mock((_req, index) => {
      const status = statuses[index];
      if (status !== undefined) {
        return textResponse("upstream unavailable", status);
      }
      return jsonResponse({ recovered: true });
    });
    const client = clientFor(server, { maxRetries: 3 });

    const res = await client.listGraphqlApis();

    expect(res.recovered).toBe(true);
    expect(server.requests).toHaveLength(4);
  });

  test("500 is retried like the other transient statuses", async () => {
    const server = mock((_req, index) =>
      index === 0 ? textResponse("boom", 500) : jsonResponse({ ok: 1 })
    );
    const client = clientFor(server);

    expect((await client.getDomainName("api.example.com")).ok).toBe(1);
    expect(server.requests).toHaveLength(2);
  });

  test("persistent 503 gives up after maxRetries and reports the parsed body", async () => {
    const server = mock(() => jsonResponse({ message: "unavailable" }, 503));
    const client = clientFor(server, { maxRetries: 2 });

    let caught: unknown;
    try {
      await client.listApiKeys("api-1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppSyncApiError);
    expect((caught as AppSyncApiError).status).toBe(503);
    expect((caught as AppSyncApiError).body).toEqual({ message: "unavailable" });
    expect(server.requests).toHaveLength(3);
  });

  test("404 is not retried", async () => {
    const server = mock(() => jsonResponse({ message: "missing" }, 404));
    const client = clientFor(server);

    await expect(client.getGraphqlApi("nope")).rejects.toBeInstanceOf(AppSyncApiError);
    expect(server.requests).toHaveLength(1);
  });

  test("network failure is retried before the final rejection", async () => {
    let attempts = 0;
    const flaky = asFetch(async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError("socket hang up");
      }
      return jsonResponse({ ok: true });
    });
    const client = new AppSyncClient({ fetch: flaky, maxRetries: 2 });

    expect((await client.getGraphqlApi("abc")).ok).toBe(true);
    expect(attempts).toBe(3);
  });

  test("a persistent network failure rejects with the original error", async () => {
    const failing = asFetch(async () => {
      throw new TypeError("connection reset");
    });
    const client = new AppSyncClient({ fetch: failing, maxRetries: 1 });

    await expect(client.getGraphqlApi("abc")).rejects.toThrow(/connection reset/);
  });
});

describe("chaos: payloads", () => {
  test("malformed JSON body is returned as raw text on success", async () => {
    const server = mock(() => textResponse("{ this is not json", 200));
    const client = clientFor(server);

    const raw: unknown = await client.getGraphqlApi("abc");
    expect(raw).toBe("{ this is not json");
  });

  test("malformed JSON on an error response is kept as the error body", async () => {
    const server = mock(() => textResponse("<html>gateway</html>", 400));
    const client = clientFor(server);

    let caught: unknown;
    try {
      await client.getGraphqlApi("abc");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppSyncApiError);
    expect((caught as AppSyncApiError).body).toBe("<html>gateway</html>");
  });

  test("empty 204 response resolves to undefined", async () => {
    const server = mock(() => new Response(null, { status: 204 }));
    const client = clientFor(server);

    expect(await client.deleteGraphqlApi("abc")).toBeUndefined();
  });

  test("truncated JSON stream is surfaced without hanging", async () => {
    const server = mock(() => textResponse('{"graphqlApi": {"apiId": "a', 200));
    const client = clientFor(server);

    const raw: unknown = await client.getGraphqlApi("abc");
    expect(raw).toBe('{"graphqlApi": {"apiId": "a');
  });

  test("CRLF and unicode payloads round-trip intact", async () => {
    const payload = { name: "line\r\nbreak", emoji: "🌿" };
    const server = mock(() => jsonResponse(payload));
    const client = clientFor(server);

    const res = await client.createGraphqlApi({ name: "x", authenticationType: "API_KEY" });
    expect(res).toEqual(payload);
  });

  test("request body is JSON-encoded once and only for mutating calls", async () => {
    const server = mock(() => jsonResponse({ ok: true }));
    const client = clientFor(server);

    await client.createResolver("api-1", "Query", { fieldName: "hello" });
    await client.getResolver("api-1", "Query", "hello");

    const posted = server.requests[0];
    const fetched = server.requests[1];
    expect(posted?.method).toBe("POST");
    expect(JSON.parse(posted?.body ?? "{}")).toEqual({ fieldName: "hello" });
    expect(fetched?.method).toBe("GET");
    expect(fetched?.body).toBeUndefined();
  });

  test("non-JSON success bodies stay strings at runtime", async () => {
    const server = mock(() => textResponse("plain text body", 200));
    const client = clientFor(server);

    const raw: unknown = await client.getGraphqlApi("abc");
    expect(typeof raw).toBe("string");
    expect(raw).toBe("plain text body");
  });

  test("empty 200 body resolves to undefined rather than throwing", async () => {
    const server = mock(() => new Response("", { status: 200 }));
    const client = clientFor(server);

    const raw: unknown = await client.getDomainName("api.example.com");
    expect(raw).toBeUndefined();
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the per-attempt timeout", async () => {
    const server = mock(() => hang());
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 0 });

    await expect(client.getGraphqlApi("abc")).rejects.toThrow();
    expect(server.requests).toHaveLength(1);
  });

  test("a timeout is retried and can recover", async () => {
    const server = mock((_req, index) => (index === 0 ? hang() : jsonResponse({ ok: true })));
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 1 });

    expect((await client.getGraphqlApi("abc")).ok).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("an external abort signal cancels the call promptly", async () => {
    const server = mock(() => hang());
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 3, timeoutMs: 0, signal: controller.signal });

    setTimeout(() => controller.abort(), 10);
    const started = Date.now();
    await expect(client.getGraphqlApi("abc")).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const server = mock(() => jsonResponse({ ok: true }));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server, { signal: controller.signal });

    await expect(client.getGraphqlApi("abc")).rejects.toThrow();
    expect(server.requests).toHaveLength(0);
  });

  test("per-request abort overrides the client-wide signal", async () => {
    const server = mock(() => jsonResponse({ ok: true }));
    const client = clientFor(server);
    const controller = new AbortController();
    controller.abort();

    await expect(client.getGraphqlApi("abc", { signal: controller.signal })).rejects.toThrow();
    expect(server.requests).toHaveLength(0);
  });
});
