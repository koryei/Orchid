import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, type TokenRefreshResult } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, failure, jsonResponse, messageOf, startMock, type MockServer } from "./chaos-server";

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg", accountName: "sampleacct" };
const PAYLOAD = { value: [] };

let server: MockServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

describe("single-flight token refresh", () => {
  test("refreshes once for ten concurrent calls", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        refreshes += 1;
        await delay(10);
        return { accessToken: `fresh-${refreshes}`, expiresInMs: 60_000 };
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => client.operationsList()));
    expect(refreshes).toBe(1);
    expect(server.calls).toHaveLength(10);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-1");
    }
  });

  test("serialises refreshes across batches instead of racing", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (current): Promise<TokenRefreshResult> => {
        refreshes += 1;
        await delay(5);
        return { accessToken: `${current ?? "none"}-${refreshes}`, expiresInMs: 1_000 };
      },
    });
    await Promise.all([client.operationsList(), client.operationsList()]);
    await delay(1_050);
    await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    expect(refreshes).toBe(2);
    const tokens = new Set(server.calls.map((call) => call.headers.get("Authorization")));
    expect(tokens.size).toBe(2);
  });

  test("a rejected refresh is reported and the next call retries it", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity provider unavailable");
        }
        return { accessToken: "recovered", expiresInMs: 60_000 };
      },
    });
    const error = await failure(client.operationsList());
    expect(messageOf(error)).toContain("identity provider unavailable");
    expect(server.calls).toHaveLength(0);
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
    expect(attempts).toBe(2);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer recovered");
  });

  test("never leaks the stale or fresh token into an error message", async () => {
    server = startMock((call) => jsonResponse({ error: call.headers.get("Authorization") }, 503));
    const client = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale-secret",
      refreshSkewMs: 0,
      maxRetries: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => ({
        accessToken: "fresh-secret",
        expiresInMs: 60_000,
      }),
    });
    const error = await failure(client.operationsList());
    const message = messageOf(error);
    expect(message).toContain("HTTP 503");
    expect(message).not.toContain("stale-secret");
    expect(message).not.toContain("fresh-secret");
  });

  test("reuses the refreshed token while it is still fresh", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "valid",
      refreshSkewMs: 1_000,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        refreshes += 1;
        return { accessToken: "unused", expiresInMs: 60_000 };
      },
    });
    await client.operationsList();
    expect(refreshes).toBe(1);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer unused");
    await client.operationsList();
    expect(refreshes).toBe(1);
    expect(server.calls).toHaveLength(2);
  });

  test("clamps a tiny token lifetime so it always refreshes eventually", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "short",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        refreshes += 1;
        return { accessToken: `short-${refreshes}`, expiresInMs: 0 };
      },
    });
    await client.operationsList();
    await delay(1_050);
    await client.operationsList();
    expect(refreshes).toBe(2);
  });

  test("a refresh fired from a retried request stays single-flight", async () => {
    server = startMock((_call, index) =>
      index === 0 ? jsonResponse({ code: "Unavailable" }, 503) : jsonResponse(PAYLOAD)
    );
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.origin,
      baseDelayMs: 1,
      maxRetries: 2,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        refreshes += 1;
        await delay(5);
        return { accessToken: `token-${refreshes}`, expiresInMs: 60_000 };
      },
    });
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
    expect(refreshes).toBe(1);
    expect(server.calls).toHaveLength(2);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});

describe("OAuth races through the MCP server", () => {
  test("concurrent MCP tool calls share a single refresh", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let refreshes = 0;
    const sdk = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        refreshes += 1;
        await delay(8);
        return { accessToken: "mcp-fresh", expiresInMs: 60_000 };
      },
    });
    const mcp = createMcpServer(sdk);
    const results = await Promise.all([
      mcp.callTool("operations_list", {}),
      mcp.callTool("batch_account_get_keys", SCOPE),
      mcp.callTool("pool_get", { ...SCOPE, poolName: "testpool" }),
      mcp.callTool("certificate_get", { ...SCOPE, certificateName: "SHA1-abc" }),
    ]);
    expect(refreshes).toBe(1);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
    expect(server.calls).toHaveLength(4);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer mcp-fresh");
    }
  });

  test("an MCP tool surfaces a failed refresh as an error result", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    const sdk = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        throw new Error("refresh denied by tenant policy");
      },
    });
    const mcp = createMcpServer(sdk);
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("refresh denied by tenant policy");
    expect(server.calls).toHaveLength(0);
  });

  test("an empty refreshed token still yields exactly one request", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    let refreshes = 0;
    const sdk = new OrchidClient({
      baseUrl: server.origin,
      accessToken: "stale",
      refreshSkewMs: 0,
      refreshToken: async (): Promise<TokenRefreshResult> => {
        refreshes += 1;
        return { accessToken: "", expiresInMs: 60_000 };
      },
    });
    await expect(sdk.operationsList()).resolves.toEqual(PAYLOAD);
    expect(refreshes).toBe(1);
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer");
  });
});
