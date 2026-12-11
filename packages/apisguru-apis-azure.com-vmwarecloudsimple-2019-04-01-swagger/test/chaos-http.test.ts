import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { VM_PAYLOAD, hangingFetch, jsonResponse, startMockServer } from "./support/mock-server";

const VM_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", virtualMachineName: "vm-1" };

function clientFor(baseUrl: string, extra: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 2, timeoutMs: 2000, ...extra });
}

describe("429 rate limiting with Retry-After", () => {
  test("honours a fractional Retry-After before succeeding", async () => {
    const server = startMockServer();
    try {
      server.push(() => jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0.05" }));
      const started = Date.now();
      const result = await clientFor(server.baseUrl).virtualMachinesGet(VM_PARAMS);
      const elapsed = Date.now() - started;
      expect(result.name).toBe("vm-1");
      expect(server.count()).toBe(2);
      expect(elapsed).toBeGreaterThanOrEqual(40);
    } finally {
      server.stop();
    }
  });

  test("retries twice on 429 then surfaces ApiError with the parsed body", async () => {
    const server = startMockServer(() => jsonResponse({ error: { code: "TooManyRequests" } }, 429));
    try {
      const error = await clientFor(server.baseUrl)
        .operationsList()
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
      }
      expect(server.count()).toBe(3);
    } finally {
      server.stop();
    }
  });

  test("falls back to linear backoff when Retry-After is a non-numeric date", async () => {
    const server = startMockServer();
    try {
      const retryAt = { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" };
      server.push(() => jsonResponse({ value: [] }, 429, retryAt));
      server.push(() => jsonResponse({ value: [] }, 429, retryAt));
      server.push(() => jsonResponse({ value: [] }));
      const result = await clientFor(server.baseUrl, { baseDelayMs: 1 }).operationsList();
      expect(result).toEqual({ value: [] });
      expect(server.count()).toBe(3);
    } finally {
      server.stop();
    }
  });
});

describe("transient 5xx outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = startMockServer();
    try {
      server.push(() => jsonResponse({ error: { code: "BadGateway" } }, 502));
      const result = await clientFor(server.baseUrl).operationsList();
      expect(result).toEqual(VM_PAYLOAD as unknown as typeof result);
      expect(server.count()).toBe(2);
    } finally {
      server.stop();
    }
  });

  test("retries two 503 responses when maxRetries allows it", async () => {
    const server = startMockServer();
    try {
      server.push(() => jsonResponse({ error: { code: "Unavailable" } }, 503));
      server.push(() => jsonResponse({ error: { code: "Unavailable" } }, 503));
      const result = await clientFor(server.baseUrl, { maxRetries: 3 }).operationsList();
      expect(result).toBeDefined();
      expect(server.count()).toBe(3);
    } finally {
      server.stop();
    }
  });

  test("gives up on a persistent 504 with ApiError", async () => {
    const server = startMockServer(() => jsonResponse({ error: { code: "GatewayTimeout" } }, 504));
    try {
      const error = await clientFor(server.baseUrl, { maxRetries: 1 })
        .operationsList()
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(504);
      }
      expect(server.count()).toBe(2);
    } finally {
      server.stop();
    }
  });

  test("does not retry a plain 500", async () => {
    const server = startMockServer(() => jsonResponse({ error: { code: "Internal" } }, 500));
    try {
      const error = await clientFor(server.baseUrl, { maxRetries: 3 })
        .operationsList()
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      expect(server.count()).toBe(1);
    } finally {
      server.stop();
    }
  });
});

describe("AbortController timeouts", () => {
  test("aborts a hung request after timeoutMs", async () => {
    const server = startMockServer(() => new Promise<Response>(() => undefined));
    try {
      const error = await clientFor(server.baseUrl, { timeoutMs: 40, maxRetries: 0 })
        .operationsList()
        .catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(String(error).toLowerCase()).toContain("abort");
    } finally {
      server.stop(true);
    }
  });

  test("aborts via the injected hanging fetch and marks the signal aborted", async () => {
    let seenSignal: AbortSignal | undefined;
    const fetchImpl = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seenSignal = init?.signal ?? undefined;
      return hangingFetch(input, init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 30, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(seenSignal?.aborted).toBe(true);
  });

  test("propagates a caller-initiated abort during a 429 backoff", async () => {
    const server = startMockServer(() => jsonResponse({ value: [] }, 429, { "Retry-After": "0.2" }));
    try {
      const controller = new AbortController();
      const pending = clientFor(server.baseUrl, { maxRetries: 2 })
        .operationsList({}, { signal: controller.signal })
        .catch((err: unknown) => err);
      setTimeout(() => controller.abort(), 20);
      const error = await pending;
      expect(error instanceof Error).toBe(true);
    } finally {
      server.stop();
    }
  });
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = startMockServer(() => new Response("{not-json", { status: 200 }));
    try {
      const error = await clientFor(server.baseUrl, { maxRetries: 0 })
        .operationsList()
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.message).toBe("Malformed JSON response");
        expect(error.body).toBe("{not-json");
      }
    } finally {
      server.stop();
    }
  });

  test("keeps the raw text body when an error response is not JSON", async () => {
    const server = startMockServer(() => new Response("boom", { status: 400 }));
    try {
      const error = await clientFor(server.baseUrl, { maxRetries: 0 })
        .operationsList()
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(400);
        expect(error.body).toBe("boom");
      }
    } finally {
      server.stop();
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const server = startMockServer(() => new Response(null, { status: 204 }));
    try {
      const result = await clientFor(server.baseUrl).virtualMachinesDelete(VM_PARAMS);
      expect(result).toBeUndefined();
      expect(server.calls[0]?.method).toBe("DELETE");
    } finally {
      server.stop();
    }
  });

  test("returns undefined for an empty 200 body", async () => {
    const server = startMockServer(() => new Response("", { status: 200 }));
    try {
      const result = await clientFor(server.baseUrl).virtualMachinesStart(VM_PARAMS);
      expect(result).toBeUndefined();
      expect(server.calls[0]?.method).toBe("POST");
    } finally {
      server.stop();
    }
  });

  test("serializes the JSON body and headers of a PUT through the mock", async () => {
    const server = startMockServer(() => jsonResponse(VM_PAYLOAD, 201));
    try {
      const client = clientFor(server.baseUrl, { accessToken: "tok-1", headers: { "X-Trace": "abc" } });
      const result = await client.virtualMachinesCreateOrUpdate({ ...VM_PARAMS, body: VM_PAYLOAD });
      expect(result.name).toBe("vm-1");
      const call = server.calls[0];
      expect(call?.method).toBe("PUT");
      expect(call?.headers.get("Authorization")).toBe("Bearer tok-1");
      expect(call?.headers.get("X-Trace")).toBe("abc");
      expect(call?.body).toBe(JSON.stringify(VM_PAYLOAD));
      expect(call?.url.searchParams.get("api-version")).toBe("2019-04-01");
    } finally {
      server.stop();
    }
  });
});
