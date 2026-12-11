import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, parseRetryAfter, type ClientOptions } from "../src/client";
import {
  type ChaosServer,
  hang,
  jsonResponse,
  noContent,
  rawResponse,
  startChaosServer,
} from "./chaos-server";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RG = "rg1";
const ENV_NAME = "env1";
const ENVIRONMENT = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.TimeSeriesInsights/environments/${ENV_NAME}`,
  kind: "Standard",
  location: "West US",
  name: ENV_NAME,
  sku: { capacity: 1, name: "S1" },
};
const PARAMS = { resourceGroupName: RG, environmentName: ENV_NAME } as const;

let server: ChaosServer;

beforeEach(() => {
  server = startChaosServer();
});

afterEach(() => {
  server.stop();
});

function makeClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    baseDelayMs: 1,
    baseUrl: server.baseUrl,
    maxDelayMs: 25,
    subscriptionId: SUB_ID,
    ...options,
  });
}

describe("chaos: transient HTTP failures", () => {
  test("retries 429 honouring a numeric Retry-After", async () => {
    server.enqueue(jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }), jsonResponse(ENVIRONMENT));
    const started = Date.now();
    const result = await makeClient().getEnvironment(PARAMS);
    expect(result.name).toBe(ENV_NAME);
    expect(server.calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("retries 429 honouring an HTTP-date Retry-After capped by maxDelayMs", async () => {
    const later = new Date(Date.now() + 60_000).toUTCString();
    server.enqueue(jsonResponse({}, 429, { "Retry-After": later }), jsonResponse(ENVIRONMENT));
    const started = Date.now();
    await makeClient({ maxDelayMs: 25 }).getEnvironment(PARAMS);
    expect(server.calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("retries 502, 503 and 504 before succeeding", async () => {
    server.enqueue(
      jsonResponse({ code: "BadGateway" }, 502),
      jsonResponse({ code: "ServiceUnavailable" }, 503),
      jsonResponse({ code: "GatewayTimeout" }, 504),
      jsonResponse(ENVIRONMENT)
    );
    const result = await makeClient({ maxRetries: 4 }).getEnvironment(PARAMS);
    expect(result.name).toBe(ENV_NAME);
    expect(server.calls).toHaveLength(4);
  });

  test("retries a 500 server error", async () => {
    server.enqueue(jsonResponse({ code: "Internal" }, 500), jsonResponse(ENVIRONMENT));
    await makeClient().getEnvironment(PARAMS);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces an ApiError with body once 429 retries are exhausted", async () => {
    server.enqueue(jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const error = await makeClient({ maxRetries: 0 }).getEnvironment(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.calls).toHaveLength(1);
  });

  test("does not retry a 404 and keeps the parsed error body", async () => {
    server.enqueue(jsonResponse({ code: "NotFound" }, 404));
    const error = await makeClient({ maxRetries: 3 }).getEnvironment(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.calls).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    let first = true;
    const client = makeClient({
      fetch: async (input, init) => {
        if (first) {
          first = false;
          throw new TypeError("Failed to fetch");
        }
        return fetch(input, init);
      },
    });
    server.enqueue(jsonResponse(ENVIRONMENT));
    const result = await client.getEnvironment(PARAMS);
    expect(result.name).toBe(ENV_NAME);
  });

  test("rethrows the network failure when retries are exhausted", async () => {
    const client = makeClient({
      fetch: async () => {
        throw new TypeError("Failed to fetch");
      },
      maxRetries: 1,
    });
    const error = await client.getEnvironment(PARAMS).catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
  });
});

describe("chaos: timeouts, aborts and payloads", () => {
  test("times out a hanging response with a 408 ApiError", async () => {
    server.enqueue(hang);
    const error = await makeClient({ maxRetries: 3, timeoutMs: 20 })
      .getEnvironment(PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(408);
      expect(error.message).toContain("timed out");
    }
    expect(server.calls).toHaveLength(1);
  });

  test("aborts in flight when the caller signal fires", async () => {
    server.enqueue(hang);
    const controller = new AbortController();
    const pending = makeClient({ timeoutMs: 5_000 }).getEnvironment(PARAMS, undefined, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    server.enqueue(rawResponse("{not-json", 200));
    const error = await makeClient({ maxRetries: 0 }).getEnvironment(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("keeps the raw text body when an error response is malformed JSON", async () => {
    server.enqueue(rawResponse("<html>bad gateway</html>", 502), rawResponse("<html>bad gateway</html>", 502));
    const error = await makeClient({ maxRetries: 1 }).getEnvironment(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("resolves an empty 204 response to undefined", async () => {
    server.enqueue(noContent());
    const result = await makeClient().deleteEnvironment(PARAMS);
    expect(result).toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
  });

  test("resolves an empty 200 body to undefined", async () => {
    server.enqueue(new Response("", { status: 200 }));
    const result = await makeClient().listOperations();
    expect(result).toBeUndefined();
  });

  test("sends api-version and bearer auth on every retried attempt", async () => {
    server.enqueue(jsonResponse({}, 503), jsonResponse(ENVIRONMENT));
    await makeClient({ accessToken: "secret-token" }).getEnvironment(PARAMS);
    expect(server.calls).toHaveLength(2);
    for (const call of server.calls) {
      expect(call.url.searchParams.get("api-version")).toBe("2018-08-15-preview");
      expect(call.headers.get("Authorization")).toBe("Bearer secret-token");
    }
  });
});

describe("chaos: Retry-After parsing", () => {
  test("parses seconds, HTTP dates and clamps to the cap", () => {
    expect(parseRetryAfter("2", 5_000)).toBe(2_000);
    expect(parseRetryAfter("120", 5_000)).toBe(5_000);
    expect(parseRetryAfter("0", 5_000)).toBe(0);
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", 5_000, now)).toBe(3_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", 1_000, now)).toBe(1_000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:00 GMT", 5_000, now)).toBe(0);
    expect(parseRetryAfter(null, 5_000)).toBeUndefined();
    expect(parseRetryAfter("", 5_000)).toBeUndefined();
    expect(parseRetryAfter("soon", 5_000)).toBeUndefined();
    expect(parseRetryAfter("-5", 5_000)).toBeUndefined();
  });
});
