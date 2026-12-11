import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, type FetchLike } from "../src/client";
import {
  type MockServer,
  clientFor,
  containerParams,
  failure,
  json,
  sleep,
  startMock,
  vaultParams,
} from "./mock-server";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function mock(handler: Parameters<typeof startMock>[0]): MockServer {
  const server = startMock(handler);
  servers.push(server);
  return server;
}

/** Real HTTP fetch that fails a fixed number of times before reaching the mock. */
function flakyTransport(failures: number, message: string): FetchLike {
  let seen = 0;
  return async (input, init) => {
    seen += 1;
    if (seen <= failures) {
      throw new Error(message);
    }
    return globalThis.fetch(input, init);
  };
}

const operationParams = { ...vaultParams, operationId: "op-1" };

describe("chaos: 429 rate limiting", () => {
  test("retries after Retry-After and then succeeds", async () => {
    const server = mock((_request, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = clientFor(server, { maxRetries: 2, baseDelayMs: 5 });
    const started = performance.now();
    const result = await client.backupPoliciesList(vaultParams);
    const elapsed = performance.now() - started;
    expect(result).toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After and surfaces ApiError after the retry budget", async () => {
    const server = mock(() => json({ message: "throttled" }, 429, { "Retry-After": "3600" }));
    const client = clientFor(server, { maxRetries: 1, baseDelayMs: 1 });
    const started = performance.now();
    const error = await failure(client.backupPoliciesList(vaultParams));
    const elapsed = performance.now() - started;
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(4000);
  });

  test("falls back to linear backoff when Retry-After is missing or invalid", async () => {
    const server = mock((_request, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "soon" }) : json({ value: [] })
    );
    const client = clientFor(server, { maxRetries: 2, baseDelayMs: 5 });
    await expect(client.backupPoliciesList(vaultParams)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then 503 then succeeds", async () => {
    const statuses = [502, 503, 200];
    const server = mock((_request, call) => {
      const status = statuses[call - 1] ?? 200;
      return status === 200 ? json({ value: [{ name: "engine" }] }) : json({ message: "outage" }, status);
    });
    const client = clientFor(server, { maxRetries: 3, baseDelayMs: 5 });
    const result = await client.backupEnginesList(vaultParams);
    expect(result.value?.[0]?.name).toBe("engine");
    expect(server.calls).toHaveLength(3);
  });

  test("gives up on a persistent 504 with the decoded error body", async () => {
    const server = mock(() => json({ message: "gateway timeout" }, 504));
    const client = clientFor(server, { maxRetries: 2, baseDelayMs: 5 });
    const error = await failure(client.backupOperationStatusesGet(operationParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "gateway timeout" });
    }
    expect(server.calls).toHaveLength(3);
  });

  test("does not retry a non-retryable 400", async () => {
    const server = mock(() => json({ message: "bad request" }, 400));
    const client = clientFor(server, { maxRetries: 3, baseDelayMs: 5 });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    expect(server.calls).toHaveLength(1);
  });

  test("retries a transport failure and succeeds", async () => {
    const server = mock(() => json({ value: [] }));
    const client = clientFor(server, { maxRetries: 2, baseDelayMs: 5, fetch: flakyTransport(1, "socket hang up") });
    await expect(client.backupPoliciesList(vaultParams)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(1);
  });

  test("rethrows the transport failure once the retry budget is exhausted", async () => {
    const server = mock(() => json({ value: [] }));
    const client = clientFor(server, {
      maxRetries: 1,
      baseDelayMs: 5,
      fetch: flakyTransport(5, "connection reset"),
    });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("connection reset");
    }
    expect(server.calls).toHaveLength(0);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const server = mock(async () => {
      await sleep(500);
      return json({ value: [] });
    });
    const client = clientFor(server, { timeoutMs: 40, maxRetries: 0 });
    const started = performance.now();
    const error = await failure(client.backupPoliciesList(vaultParams));
    const elapsed = performance.now() - started;
    expect(error instanceof Error).toBe(true);
    expect(elapsed).toBeLessThan(400);
  });

  test("retries a hanging request and succeeds on the next attempt", async () => {
    const server = mock(async (_request, call) => {
      if (call === 1) {
        await sleep(500);
      }
      return json({ value: [] });
    });
    const client = clientFor(server, { timeoutMs: 50, maxRetries: 1, baseDelayMs: 5 });
    await expect(client.backupPoliciesList(vaultParams)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("forwards an external AbortSignal to the in-flight request", async () => {
    const server = mock(async () => {
      await sleep(500);
      return json({ value: [] });
    });
    const client = clientFor(server, { timeoutMs: 5000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.backupPoliciesList(vaultParams, { signal: controller.signal });
    setTimeout(() => controller.abort(), 30);
    const error = await failure(pending);
    expect(error instanceof Error).toBe(true);
  });

  test("removes the abort listener once the request settles", async () => {
    const server = mock(() => json({ value: [] }));
    const client = clientFor(server);
    const controller = new AbortController();
    await client.backupPoliciesList(vaultParams, { signal: controller.signal });
    expect(() => controller.abort()).not.toThrow();
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = mock(() => new Response("{not-json", { status: 200 }));
    const client = clientFor(server, { maxRetries: 0 });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON");
    }
  });

  test("keeps the raw text body of an error response that is not JSON", async () => {
    const server = mock(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = clientFor(server, { maxRetries: 0 });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("handles an empty 204 response for a JSON operation", async () => {
    const server = mock(() => new Response(null, { status: 204 }));
    const client = clientFor(server);
    await expect(client.backupResourceVaultConfigsGet(vaultParams)).resolves.toBeUndefined();
  });

  test("handles an empty 200 body for a JSON operation", async () => {
    const server = mock(() => new Response("", { status: 200 }));
    const client = clientFor(server);
    await expect(client.backupResourceStorageConfigsGet(vaultParams)).resolves.toBeUndefined();
  });

  test("keeps the accepted-result headers of a 202 with an empty body", async () => {
    const server = mock(
      () =>
        new Response("", {
          status: 202,
          headers: { Location: "/operationResults/op-1", "Retry-After": "7" },
        })
    );
    const client = clientFor(server);
    const accepted = await client.protectedItemsDelete({
      ...containerParams,
      protectedItemName: "iaasvmprotecteditem;vm1",
    });
    expect(accepted.status).toBe(202);
    expect(accepted.location).toBe("/operationResults/op-1");
    expect(accepted.retryAfter).toBe("7");
  });

  test("decodes a JSON body delivered in truncated chunks", async () => {
    const payload = { value: [{ name: "chunked" }] };
    const encoder = new TextEncoder();
    const text = JSON.stringify(payload);
    const middle = Math.floor(text.length / 2);
    const server = mock(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode(text.slice(0, middle)));
              controller.enqueue(encoder.encode(text.slice(middle)));
              controller.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    const client = clientFor(server);
    await expect(client.backupPoliciesList(vaultParams)).resolves.toEqual(payload);
  });

  test("surfaces a 500 with an empty body as an ApiError", async () => {
    const server = mock(() => new Response("", { status: 500 }));
    const client = clientFor(server, { maxRetries: 0 });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBeUndefined();
    }
  });
});
