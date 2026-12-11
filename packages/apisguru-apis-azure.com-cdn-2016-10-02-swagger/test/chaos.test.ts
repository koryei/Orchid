import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

interface Reply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

interface RecordedRequest {
  method: string;
  url: string;
  body: string;
  authorization: string | null;
}

interface MockServer {
  baseUrl: string;
  calls: () => number;
  requests: RecordedRequest[];
  stop: () => void;
}

const servers: MockServer[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.stop();
  }
});

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Stateful mock HTTP server whose reply is scripted per request number. */
function mockServer(script: (call: number) => Reply): MockServer {
  const requests: RecordedRequest[] = [];
  const bunServer = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const body = await request.text();
      requests.push({
        method: request.method,
        url: request.url,
        body,
        authorization: request.headers.get("authorization"),
      });
      const reply = script(requests.length);
      if (reply.delayMs !== undefined && reply.delayMs > 0) {
        await sleep(reply.delayMs);
      }
      return new Response(reply.body ?? null, {
        status: reply.status ?? 200,
        headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
      });
    },
  });
  const port = bunServer.port;
  if (port === undefined) {
    throw new Error("mock server did not bind a port");
  }
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${port}`,
    calls: () => requests.length,
    requests,
    stop: () => {
      bunServer.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

const PROFILE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "p1" };
const PROFILE_BODY = JSON.stringify({ name: "p1", location: "westus", sku: { name: "Standard_Verizon" } });

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After before retrying and then succeeds", async () => {
    const server = mockServer((call) =>
      call === 1
        ? { status: 429, body: JSON.stringify({ message: "slow down" }), headers: { "Retry-After": "0.05" } }
        : { body: PROFILE_BODY }
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const startedAt = Date.now();
    const profile = await client.profilesGet(PROFILE_PARAMS);
    const elapsed = Date.now() - startedAt;
    expect(profile.name).toBe("p1");
    expect(server.calls()).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    const server = mockServer((call) =>
      call < 3
        ? { status: 429, body: "{}", headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } }
        : { body: JSON.stringify({ value: [] }) }
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(3);
  });

  test("surfaces ApiError 429 with the parsed body once retries are exhausted", async () => {
    const server = mockServer(() => ({
      status: 429,
      body: JSON.stringify({ code: "TooManyRequests" }),
      headers: { "Retry-After": "0" },
    }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.calls()).toBe(3);
  });

  test("retries across a mixed 429 then 503 then 200 sequence", async () => {
    const server = mockServer((call) => {
      if (call === 1) {
        return { status: 429, body: "{}", headers: { "Retry-After": "0.01" } };
      }
      if (call === 2) {
        return { status: 503, body: "{}" };
      }
      return { body: PROFILE_BODY };
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const profile = await client.profilesGet(PROFILE_PARAMS);
    expect(profile.sku.name).toBe("Standard_Verizon");
    expect(server.calls()).toBe(3);
  });
});

describe("chaos: transient 5xx outage", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = mockServer((call) => (call === 1 ? { status: 502, body: "{}" } : { body: PROFILE_BODY }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toMatchObject({ name: "p1" });
    expect(server.calls()).toBe(2);
  });

  test("retries 503 and 504 before succeeding", async () => {
    const server = mockServer((call) => {
      if (call === 1) {
        return { status: 503, body: "{}" };
      }
      if (call === 2) {
        return { status: 504, body: "{}" };
      }
      return { body: JSON.stringify({ value: [] }) };
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(3);
  });

  test("does not retry a non-retryable 500", async () => {
    const server = mockServer(() => ({ status: 500, body: JSON.stringify({ code: "Internal" }) }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ code: "Internal" });
    }
    expect(server.calls()).toBe(1);
  });

  test("surfaces the last 502 after exhausting every retry", async () => {
    const server = mockServer(() => ({ status: 502, body: JSON.stringify({ code: "BadGateway" }) }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
    }
    expect(server.calls()).toBe(3);
  });
});
