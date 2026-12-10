import { describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client.js";

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  managedInstanceName: "mi-1",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function asFetch(impl: () => Promise<Response>): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

describe("transport resilience", () => {
  test("honours a Retry-After header before retrying a 502", async () => {
    const timestamps: number[] = [];
    const impl = async (): Promise<Response> => {
      timestamps.push(Date.now());
      return timestamps.length === 1
        ? jsonResponse({ error: "bad gateway" }, 502, { "Retry-After": "1" })
        : jsonResponse({ value: [] });
    };
    const client = createClient({ fetch: asFetch(impl), baseDelayMs: 1 });

    const result = await client.listByInstance(scope);

    expect(result).toEqual({ value: [] });
    expect(timestamps.length).toBe(2);
    const first = timestamps[0] ?? 0;
    const second = timestamps[1] ?? 0;
    expect(second - first).toBeGreaterThanOrEqual(500);
  });

  test("retries a 504 gateway timeout and then succeeds", async () => {
    let attempts = 0;
    const impl = async (): Promise<Response> => {
      attempts++;
      return attempts === 1 ? jsonResponse({ error: "timeout" }, 504) : jsonResponse({ value: [] });
    };
    const client = createClient({ fetch: asFetch(impl), baseDelayMs: 1 });

    await expect(client.listByInstance(scope)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("does not retry a 400 bad request", async () => {
    let attempts = 0;
    const impl = async (): Promise<Response> => {
      attempts++;
      return jsonResponse({ error: "bad request" }, 400);
    };
    const client = createClient({ fetch: asFetch(impl), baseDelayMs: 1 });

    await expect(client.listByInstance(scope)).rejects.toBeInstanceOf(ApiError);
    expect(attempts).toBe(1);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const impl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }
      });
    };
    const client = createClient({
      fetch: impl as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(client.listByInstance(scope)).rejects.toThrow("aborted");
  });

  test("propagates a network rejection as an error", async () => {
    const impl = async (): Promise<Response> => {
      throw new Error("connection reset");
    };
    const client = createClient({ fetch: asFetch(impl), maxRetries: 0, baseDelayMs: 1 });

    await expect(
      client.getAdministrator({ ...scope, administratorName: "ActiveDirectory" })
    ).rejects.toThrow("connection reset");
  });

  test("sends caller supplied headers on every request", async () => {
    let seen: Headers | undefined;
    const impl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      seen = new Headers(init?.headers);
      return jsonResponse({ value: [] });
    };
    const client = createClient({
      fetch: impl as typeof globalThis.fetch,
      headers: { Authorization: "Bearer test-token", "x-ms-client-request-id": "req-1" },
    });

    await client.listByInstance(scope);

    expect(seen?.get("Authorization")).toBe("Bearer test-token");
    expect(seen?.get("x-ms-client-request-id")).toBe("req-1");
  });
});
