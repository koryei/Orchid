import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SecurityError } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, startChaosServer, type ChaosServer } from "./chaos-harness";

let server: ChaosServer;

beforeAll(() => {
  server = startChaosServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.requests.length = 0;
  server.script([]);
});

function client(options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 0, ...options });
}

/** A token provider that counts calls and resolves slowly, widening the race window. */
function slowProvider(token = "race-token-abcdefgh"): { provider: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    provider: async () => {
      calls += 1;
      const issued = calls;
      await delay(15);
      return `${token}-${issued}`;
    },
  };
}

describe("oauth race: single-flight refresh", () => {
  test("concurrent requests share exactly one refresh", async () => {
    const { provider, calls } = slowProvider();
    const api = client({ getAccessToken: provider });
    await Promise.all([
      api.getFilters(),
      api.getDomains(),
      api.getBrand("N12"),
      api.getCategory(["women", "shoes"]),
      api.getRecommendations(["TC021A00J-A11"]),
    ]);
    expect(calls()).toBe(1);
    expect(server.requests).toHaveLength(5);
    for (const request of server.requests) {
      expect(request.authorization).toBe("Bearer race-token-abcdefgh-1");
    }
  });

  test("the cached token is reused for later sequential calls", async () => {
    const { provider, calls } = slowProvider();
    const api = client({ getAccessToken: provider });
    await api.getFilters();
    await api.getFilters();
    await api.getDomains();
    expect(calls()).toBe(1);
  });

  test("invalidateToken forces exactly one new refresh for the next burst", async () => {
    const { provider, calls } = slowProvider();
    const api = client({ getAccessToken: provider });
    await api.getFilters();
    api.invalidateToken();
    await Promise.all([api.getFilters(), api.getDomains(), api.getFilters()]);
    expect(calls()).toBe(2);
    expect(server.requests.at(-1)?.authorization).toBe("Bearer race-token-abcdefgh-2");
  });

  test("a failed refresh rejects every waiter and the next call retries", async () => {
    let calls = 0;
    const api = client({
      getAccessToken: async () => {
        calls += 1;
        await delay(10);
        if (calls === 1) {
          throw new Error("refresh exploded");
        }
        return "recovered-token-1234";
      },
    });
    const results = await Promise.allSettled([api.getFilters(), api.getDomains(), api.getBrand("N12")]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toBe(1);
    await api.getFilters();
    expect(calls).toBe(2);
    expect(server.requests.at(-1)?.authorization).toBe("Bearer recovered-token-1234");
  });

  test("an empty token from the provider is rejected as a security error", async () => {
    const api = client({ getAccessToken: async () => "" });
    const error = await api.getFilters().catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("a non-string token is rejected", async () => {
    const api = client({ getAccessToken: async () => 42 as unknown as string });
    const error = await api.getFilters().catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("without a provider no Authorization header is sent", async () => {
    await client().getFilters();
    expect(server.requests[0]?.authorization).toBeNull();
  });

  test("a 401 during a burst invalidates the token for the following call", async () => {
    let calls = 0;
    server.script([{ status: 401, body: '{"message":"expired"}' }, { status: 200, body: "[]" }]);
    const api = client({
      getAccessToken: async () => {
        calls += 1;
        return `token-value-${calls}`;
      },
    });
    await api.getFilters().catch(() => undefined);
    expect(calls).toBe(1);
    await api.getFilters();
    expect(calls).toBe(2);
  });

  test("the bearer token never leaks into an error message", async () => {
    const secret = "leaky-token-0123456789";
    server.script([{ status: 500, body: `{"message":"rejected ${secret}"}` }]);
    const api = client({ getAccessToken: async () => secret });
    const error = await api.getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
    }
  });
});

describe("oauth race: MCP tools share one client", () => {
  test("concurrent MCP tool calls trigger a single refresh", async () => {
    const { provider, calls } = slowProvider("mcp-token-abcdefgh");
    const mcp = createMcpServer(client({ getAccessToken: provider }));
    const results = await Promise.all([
      mcp.callTool("get_domains", {}),
      mcp.callTool("get_filters", {}),
      mcp.callTool("get_filter", { filterName: "color" }),
      mcp.callTool("get_brand", { key: "N12" }),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(calls()).toBe(1);
    expect(server.requests).toHaveLength(4);
  });

  test("MCP tool failures stay isolated per call", async () => {
    server.script([{ status: 500, body: '{"message":"boom"}' }, { status: 200, body: "[]" }]);
    const mcp = createMcpServer(client());
    const failure = await mcp.callTool("get_domains", {});
    expect(failure.isError).toBe(true);
    const success = await mcp.callTool("get_filters", {});
    expect(success.isError).toBeUndefined();
  });

  test("invalid MCP input never reaches the network", async () => {
    const mcp = createMcpServer(client());
    const rejected = await mcp.callTool("get_brand", { key: "" });
    expect(rejected.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });
});
