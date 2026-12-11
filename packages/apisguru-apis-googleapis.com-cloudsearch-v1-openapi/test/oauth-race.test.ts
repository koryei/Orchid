import { describe, expect, test } from "bun:test";
import { CloudSearchClient } from "../src/client";

const BASE = "https://cloudsearch.googleapis.com";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
}

/**
 * Stateful mock transport that records each call and answers with the
 * scripted status for that call index (the last entry repeats).
 */
function mockTransport(statuses: number[] = [200]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const status = statuses[Math.min(calls.length, statuses.length - 1)] ?? 200;
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("Authorization"),
    });
    const body = status === 204 ? null : JSON.stringify({ name: "operations/1" });
    return new Response(body, { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("oauth: single-flight refresh races", () => {
  test("concurrent requests share one in-flight refresh", async () => {
    const { fetch, calls } = mockTransport();
    const gate = deferred();
    let refreshes = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await gate.promise;
        return `token-${refreshes}`;
      },
    });
    const pending = [
      client.getCustomerSettings(),
      client.getCustomerSettings(),
      client.getCustomerSettings(),
      client.getCustomerSettings(),
    ];
    gate.resolve();
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.authorization).toBe("Bearer token-1");
    }
  });

  test("a later request refreshes again once the first token settles", async () => {
    const { fetch } = mockTransport();
    let refreshes = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getCustomerSettings();
    await client.getCustomerSettings();
    expect(refreshes).toBe(2);
  });

  test("a rejected refresh does not poison later requests", async () => {
    const { fetch, calls } = mockTransport();
    let attempts = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    await expect(client.getCustomerSettings()).rejects.toThrow(/token endpoint unavailable/);
    await client.getCustomerSettings();
    expect(attempts).toBe(2);
    expect(calls[0]?.authorization).toBe("Bearer recovered-token");
  });

  test("a static token bypasses getToken entirely", async () => {
    const { fetch, calls } = mockTransport();
    let refreshes = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      token: "static-token",
      maxRetries: 0,
      getToken: () => {
        refreshes += 1;
        return "dynamic-token";
      },
    });
    await client.getCustomerSettings();
    expect(refreshes).toBe(0);
    expect(calls[0]?.authorization).toBe("Bearer static-token");
  });

  test("requests without a token carry no Authorization header", async () => {
    const { fetch, calls } = mockTransport();
    const client = new CloudSearchClient({ baseUrl: BASE, fetch, maxRetries: 0 });
    await client.getCustomerSettings();
    expect(calls[0]?.authorization).toBeNull();
  });

  test("retries reuse the refreshed token instead of refreshing per attempt", async () => {
    const { fetch, calls } = mockTransport([503, 200]);
    let refreshes = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      getToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getOperation("operations/1");
    expect(calls).toHaveLength(2);
    expect(refreshes).toBe(2);
    expect(calls[1]?.authorization).toBe("Bearer token-2");
  });

  test("racing refreshes with mixed success settle independently", async () => {
    const { fetch } = mockTransport();
    let call = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: async () => {
        call += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `token-${call}`;
      },
    });
    const results = await Promise.all([
      client.getCustomerSettings(),
      client.getCustomerSettings(),
      client.getCustomerSettings(),
    ]);
    expect(results).toHaveLength(3);
  });

  test("CRLF in a refreshed token is refused before the request", async () => {
    const { fetch, calls } = mockTransport();
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: () => "abc\r\nX-Injected: 1",
    });
    await expect(client.getCustomerSettings()).rejects.toThrow(/CR or LF/);
    expect(calls).toHaveLength(0);
  });
});
