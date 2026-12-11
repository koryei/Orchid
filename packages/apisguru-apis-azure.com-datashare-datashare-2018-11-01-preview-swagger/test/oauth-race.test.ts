import { describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions } from "../src/client";
import { createMcpTools } from "../src/mcp";
import { withMock, type ChaosMock } from "./mock-server";

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", accountName: "account-1" };

function clientFor(mock: ChaosMock, overrides: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: mock.baseUrl, ...overrides });
}

function authHeaders(mock: ChaosMock): (string | undefined)[] {
  return mock.requests.map((request) => request.headers["authorization"]);
}

describe("chaos: OAuth single-flight refresh", () => {
  test("collapses 32 concurrent requests into one provider call", async () => {
    await withMock(async (mock) => {
      let refreshes = 0;
      const client = clientFor(mock, {
        accessTokenProvider: async () => {
          refreshes += 1;
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 5);
          });
          return `token-${refreshes}`;
        },
      });
      const calls = Array.from({ length: 32 }, () => client.operationsList());
      await Promise.all(calls);
      expect(refreshes).toBe(1);
      expect(mock.requests).toHaveLength(32);
      expect(new Set(authHeaders(mock))).toEqual(new Set(["Bearer token-1"]));
    });
  });

  test("sends the refreshed bearer token on every request", async () => {
    await withMock(async (mock) => {
      const client = clientFor(mock, { accessTokenProvider: async () => "fresh-token" });
      await client.operationsList();
      await client.operationsList();
      expect(authHeaders(mock)).toEqual(["Bearer fresh-token", "Bearer fresh-token"]);
    });
  });

  test("re-refreshes after invalidateToken and converges on the new token", async () => {
    await withMock(async (mock) => {
      let refreshes = 0;
      const client = clientFor(mock, {
        accessTokenProvider: async () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      });
      await client.operationsList();
      expect(refreshes).toBe(1);
      client.invalidateToken();
      await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
      expect(refreshes).toBe(2);
      expect(authHeaders(mock)).toEqual([
        "Bearer token-1",
        "Bearer token-2",
        "Bearer token-2",
        "Bearer token-2",
      ]);
    });
  });

  test("recovers from a rejected refresh after invalidateToken", async () => {
    await withMock(async (mock) => {
      let attempts = 0;
      const client = clientFor(mock, {
        maxRetries: 0,
        accessTokenProvider: async () => {
          attempts += 1;
          if (attempts === 1) {
            throw new Error("refresh rejected");
          }
          return "recovered-token";
        },
      });
      await expect(client.operationsList()).rejects.toThrow("refresh rejected");
      expect(mock.requests).toHaveLength(0);
      client.invalidateToken();
      expect(await client.operationsList()).toEqual({ value: [] });
      expect(attempts).toBe(2);
      expect(authHeaders(mock)).toEqual(["Bearer recovered-token"]);
    });
  });

  test("shares one rejection between concurrent callers", async () => {
    await withMock(async (mock) => {
      let attempts = 0;
      const client = clientFor(mock, {
        accessTokenProvider: async () => {
          attempts += 1;
          await Promise.resolve();
          throw new Error("refresh mutex expired");
        },
      });
      const raced = await Promise.allSettled([client.operationsList(), client.operationsList()]);
      expect(raced.every((entry) => entry.status === "rejected")).toBe(true);
      expect(attempts).toBe(1);
      expect(mock.requests).toHaveLength(0);
    });
  });

  test("prefers a static access token when no provider is configured", async () => {
    await withMock(async (mock) => {
      const client = clientFor(mock, { accessToken: "static-token" });
      await client.operationsList();
      expect(authHeaders(mock)).toEqual(["Bearer static-token"]);
    });
  });

  test("sends no Authorization header when no credentials exist", async () => {
    await withMock(async (mock) => {
      const client = clientFor(mock);
      await client.operationsList();
      expect(authHeaders(mock)).toEqual([undefined]);
    });
  });

  test("keeps the refreshed token stable across retries of one call", async () => {
    await withMock(async (mock) => {
      let refreshes = 0;
      mock.push(
        { kind: "json", body: { error: { code: "TooManyRequests" } }, status: 429, headers: { "Retry-After": "0" } },
        { kind: "json", body: { value: [] } }
      );
      const client = clientFor(mock, {
        baseDelayMs: 1,
        maxRetries: 1,
        accessTokenProvider: async () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      });
      await client.operationsList();
      expect(refreshes).toBe(1);
      expect(authHeaders(mock)).toEqual(["Bearer token-1", "Bearer token-1"]);
    });
  });

  test("forwards a refresh failure message unchanged when no token exists yet", async () => {
    const client = new OrchidClient({
      accessTokenProvider: async () => {
        throw new Error("oauth exchange failed");
      },
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await expect(client.operationsList()).rejects.toThrow("oauth exchange failed");
  });

  test("MCP handlers reuse one refreshed token across parallel tool calls", async () => {
    await withMock(async (mock) => {
      let refreshes = 0;
      const client = clientFor(mock, {
        accessTokenProvider: async () => {
          refreshes += 1;
          await Promise.resolve();
          return "mcp-token";
        },
      });
      const tools = createMcpTools(client);
      const operations = tools.find((tool) => tool.name === "operations_list");
      const shares = tools.find((tool) => tool.name === "shares_get");
      if (!operations || !shares) {
        throw new Error("expected MCP tools are missing");
      }
      const results = await Promise.all([
        operations.handler({}),
        operations.handler({}),
        shares.handler({ ...SCOPE, shareName: "share-1" }),
        shares.handler({ ...SCOPE, shareName: "share-2" }),
      ]);
      expect(results.every((result) => result.isError === undefined)).toBe(true);
      expect(refreshes).toBe(1);
      expect(mock.requests).toHaveLength(4);
    });
  });
});
