import { describe, expect, test } from "bun:test";
import { ApiError, PowerToolsClient, type TokenProvider } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, jsonResponse, statefulFetch } from "./mock";

/** Token provider that counts refreshes and can be made slow or failing. */
function countingProvider(options: { delayMs?: number; failures?: number } = {}): TokenProvider & {
  refreshes: number;
} {
  const provider = {
    refreshes: 0,
    async getToken(): Promise<string> {
      provider.refreshes += 1;
      const issued = provider.refreshes;
      if (options.delayMs !== undefined) {
        await delay(options.delayMs);
      }
      if (options.failures !== undefined && issued <= options.failures) {
        throw new Error("token endpoint unavailable");
      }
      return `token-${issued}`;
    },
  };
  return provider;
}

describe("OAuth refresh races", () => {
  test("concurrent calls share a single token refresh", async () => {
    const provider = countingProvider({ delayMs: 5 });
    const { fetch, calls } = statefulFetch(() => jsonResponse({ result: 1 }));
    const client = new PowerToolsClient({ fetch, auth: provider });
    const results = await Promise.all([
      client.calculateSum({ decimals: 0, input: [1] }),
      client.calculateAverage({ decimals: 0, input: [1] }),
      client.calculateMedian({ decimals: 0, input: [1] }),
      client.calculateVariance({ decimals: 0, input: [1] }),
    ]);
    expect(results.every((entry) => entry.result === 1)).toBe(true);
    expect(provider.refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a later wave of calls reuses the cached token", async () => {
    const provider = countingProvider();
    const { fetch } = statefulFetch(() => jsonResponse({ result: 2 }));
    const client = new PowerToolsClient({ fetch, auth: provider });
    await client.calculateSum({ decimals: 0, input: [1] });
    await client.calculateSum({ decimals: 0, input: [1] });
    expect(provider.refreshes).toBe(1);
    expect(client.currentToken).toBe("token-1");
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    const provider = countingProvider({ failures: 1 });
    const { fetch } = statefulFetch(() => jsonResponse({ result: 3 }));
    const client = new PowerToolsClient({ fetch, auth: provider, maxRetries: 0 });
    await expect(client.calculateSum({ decimals: 0, input: [1] })).rejects.toThrow("token endpoint unavailable");
    await expect(client.calculateSum({ decimals: 0, input: [1] })).resolves.toEqual({ result: 3 });
    expect(provider.refreshes).toBe(2);
  });

  test("every waiter of a failed refresh observes the same rejection", async () => {
    const provider = countingProvider({ delayMs: 5, failures: 1 });
    const { fetch } = statefulFetch(() => jsonResponse({ result: 1 }));
    const client = new PowerToolsClient({ fetch, auth: provider, maxRetries: 0 });
    const outcomes = await Promise.allSettled([
      client.calculateSum({ decimals: 0, input: [1] }),
      client.calculateSine({ decimals: 0, input: 0 }),
      client.calculateCosine({ decimals: 0, input: 0 }),
    ]);
    expect(outcomes.every((entry) => entry.status === "rejected")).toBe(true);
    expect(provider.refreshes).toBe(1);
  });

  test("a 401 invalidates the token so the next call refreshes again", async () => {
    const provider = countingProvider();
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? jsonResponse({ error: "expired" }, 401) : jsonResponse({ result: 5 })
    );
    const client = new PowerToolsClient({ fetch, auth: provider, maxRetries: 0 });
    await expect(client.calculateSum({ decimals: 0, input: [1] })).rejects.toThrow("HTTP 401");
    expect(client.currentToken).toBeNull();
    await expect(client.calculateSum({ decimals: 0, input: [1] })).resolves.toEqual({ result: 5 });
    expect(provider.refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("invalidateToken forces the next refresh even without an error", async () => {
    const provider = countingProvider();
    const { fetch } = statefulFetch(() => jsonResponse({ result: 1 }));
    const client = new PowerToolsClient({ fetch, auth: provider });
    await client.calculateSum({ decimals: 0, input: [1] });
    client.invalidateToken();
    await client.calculateSum({ decimals: 0, input: [1] });
    expect(provider.refreshes).toBe(2);
  });

  test("a race between many callers and a mid-flight invalidation stays consistent", async () => {
    const provider = countingProvider({ delayMs: 2 });
    const { fetch, calls } = statefulFetch(() => jsonResponse({ result: 1 }));
    const client = new PowerToolsClient({ fetch, auth: provider });
    const first = Promise.all([
      client.calculateSum({ decimals: 0, input: [1] }),
      client.calculateSum({ decimals: 0, input: [1] }),
    ]);
    client.invalidateToken();
    const second = Promise.all([
      client.calculateSum({ decimals: 0, input: [1] }),
      client.calculateSum({ decimals: 0, input: [1] }),
    ]);
    await Promise.all([first, second]);
    expect(calls).toHaveLength(4);
    const tokens = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(tokens.size).toBeLessThanOrEqual(2);
    expect(provider.refreshes).toBeLessThanOrEqual(2);
  });

  test("accessToken rejects when no provider is configured", async () => {
    const client = new PowerToolsClient({ fetch: statefulFetch(() => jsonResponse({})).fetch });
    await expect(client.accessToken()).rejects.toThrow("No token provider configured");
  });

  test("a CRLF in the token is rejected before the request is sent", async () => {
    const provider: TokenProvider = { getToken: async () => "abc\r\nX-Injected: 1" };
    const { fetch, calls } = statefulFetch(() => jsonResponse({ result: 1 }));
    const client = new PowerToolsClient({ fetch, auth: provider, maxRetries: 0 });
    await expect(client.calculateSum({ decimals: 0, input: [1] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("token refresh failures surface through the MCP handler", async () => {
    const provider: TokenProvider = {
      getToken: async () => {
        throw new Error("refresh denied");
      },
    };
    const { fetch } = statefulFetch(() => jsonResponse({ result: 1 }));
    const server = createMcpServer(new PowerToolsClient({ fetch, auth: provider, maxRetries: 0 }));
    const result = await server.callTool("calculate_sum", { decimals: 0, input: [1, 2] });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("refresh denied");
  });

  test("an auth failure does not poison a later successful call", async () => {
    const provider = countingProvider({ failures: 1 });
    const { fetch } = statefulFetch(() => jsonResponse({ result: 8 }));
    const client = new PowerToolsClient({ fetch, auth: provider, maxRetries: 0 });
    const failed = await client.calculateSum({ decimals: 0, input: [1] }).catch((err: unknown) => err);
    expect(failed instanceof ApiError).toBe(false);
    const ok = await client.calculateSum({ decimals: 0, input: [1] });
    expect(ok.result).toBe(8);
  });
});
