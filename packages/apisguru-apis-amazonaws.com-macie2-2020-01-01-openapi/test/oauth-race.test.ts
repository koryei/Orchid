import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { TokenManager, type TokenSet } from "../src/auth";
import { ApiError, MacieClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startMockServer, type MockServer } from "./support/mock-server";

let server: MockServer;

beforeEach(() => {
  server = startMockServer();
});

afterEach(() => {
  server.stop();
});

function countingClock(start = 0): { now: () => number; advance: (ms: number) => void } {
  let current = start;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
}

function tokenManager(
  tokens: readonly string[],
  options: { delayMs?: number; clock?: { now: () => number; advance: (ms: number) => void } } = {}
): { manager: TokenManager; calls: () => number } {
  let calls = 0;
  const manager = new TokenManager({
    now: options.clock?.now,
    refresh: async (previous?: TokenSet): Promise<TokenSet> => {
      const token = tokens[calls] ?? `fallback-${calls}`;
      calls += 1;
      if (options.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      return {
        accessToken: token,
        expiresAt: options.clock ? options.clock.now() + 3_600_000 : Date.now() + 3_600_000,
        refreshToken: previous?.refreshToken ?? "r-0",
      };
    },
  });
  return { manager, calls: () => calls };
}

describe("oauth: single-flight refresh", () => {
  test("concurrent callers share exactly one refresh", async () => {
    const { manager, calls } = tokenManager(["tok-a"], { delayMs: 20 });
    const results = await Promise.all(Array.from({ length: 25 }, () => manager.getToken()));
    expect(new Set(results)).toEqual(new Set(["tok-a"]));
    expect(calls()).toBe(1);
    expect(manager.refreshCalls).toBe(1);
  });

  test("a cached token is reused without refreshing", async () => {
    const { manager, calls } = tokenManager(["tok-a"]);
    expect(await manager.getToken()).toBe("tok-a");
    expect(await manager.getToken()).toBe("tok-a");
    expect(calls()).toBe(1);
  });

  test("an expired token triggers exactly one more refresh", async () => {
    const clock = countingClock();
    const { manager, calls } = tokenManager(["tok-a", "tok-b"], { clock });
    expect(await manager.getToken()).toBe("tok-a");
    clock.advance(3_600_000);
    expect(manager.isExpired()).toBe(true);
    expect(await manager.getToken()).toBe("tok-b");
    expect(calls()).toBe(2);
  });

  test("the expiry skew refreshes early", async () => {
    const clock = countingClock();
    const { manager, calls } = tokenManager(["tok-a", "tok-b"], { clock });
    await manager.getToken();
    clock.advance(3_600_000 - 29_000);
    expect(manager.isExpired()).toBe(true);
    await manager.getToken();
    expect(calls()).toBe(2);
  });

  test("a failed refresh is not cached and is retried by the next caller", async () => {
    let attempts = 0;
    const manager = new TokenManager({
      refresh: async (): Promise<TokenSet> => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint down");
        }
        return { accessToken: "tok-recovered" };
      },
    });
    const first = await manager.getToken().catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    if (first instanceof Error) {
      expect(first.message).toContain("token endpoint down");
    }
    expect(await manager.getToken()).toBe("tok-recovered");
    expect(attempts).toBe(2);
  });

  test("every waiter sees the same rejection", async () => {
    const manager = new TokenManager({
      refresh: async (): Promise<TokenSet> => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        throw new Error("refresh exploded");
      },
    });
    const settled = await Promise.allSettled([
      manager.getToken(),
      manager.getToken(),
      manager.getToken(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(manager.refreshCalls).toBe(1);
  });

  test("a refresh that resolves an empty token is rejected", async () => {
    const manager = new TokenManager({ refresh: async () => ({ accessToken: "" }) });
    await expect(manager.getToken()).rejects.toThrow("empty access token");
  });

  test("invalidate only clears the token it was told about", async () => {
    const { manager } = tokenManager(["tok-a", "tok-b"]);
    await manager.getToken();
    manager.invalidate("stale-token");
    expect(manager.peek()?.accessToken).toBe("tok-a");
    manager.invalidate("tok-a");
    expect(manager.peek()).toBeUndefined();
  });

  test("a late 401 cannot evict a token refreshed by a concurrent request", async () => {
    const { manager } = tokenManager(["tok-a", "tok-b"]);
    await manager.getToken();
    manager.invalidate("tok-a");
    const fresh = await manager.getToken();
    expect(fresh).toBe("tok-b");
    manager.invalidate("tok-a");
    expect(manager.peek()?.accessToken).toBe("tok-b");
  });
});

describe("oauth: client integration", () => {
  test("requests carry the bearer token and refresh once under load", async () => {
    const { manager, calls } = tokenManager(["tok-live"], { delayMs: 10 });
    const client = new MacieClient({
      baseUrl: server.baseUrl,
      auth: manager,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    for (let index = 0; index < 12; index += 1) {
      server.push({ kind: "json", status: 200, body: { index } });
    }
    await Promise.all(Array.from({ length: 12 }, () => client.getMacieSession()));
    expect(calls()).toBe(1);
    const hits = server.hits("/macie");
    expect(hits).toHaveLength(12);
    expect(hits.every((hit) => hit.headers.get("Authorization") === "Bearer tok-live")).toBe(true);
  });

  test("an explicit Authorization header wins over the token manager", async () => {
    const { manager } = tokenManager(["tok-managed"]);
    const client = new MacieClient({ baseUrl: server.baseUrl, auth: manager, maxRetries: 0 });
    server.push({ kind: "json", status: 200, body: {} });
    await client.getMacieSession({ headers: { Authorization: "Bearer explicit" } });
    expect(server.hits("/macie")[0]?.headers.get("Authorization")).toBe("Bearer explicit");
  });

  test("a 401 invalidates the token so the next call refreshes", async () => {
    const { manager, calls } = tokenManager(["tok-old", "tok-new"]);
    const client = new MacieClient({ baseUrl: server.baseUrl, auth: manager, maxRetries: 0 });
    server.push({ kind: "json", status: 401, body: { message: "expired" } });
    const error = await client.getMacieSession().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(manager.peek()).toBeUndefined();
    server.push({ kind: "json", status: 200, body: { status: "ENABLED" } });
    await client.getMacieSession();
    expect(calls()).toBe(2);
    expect(server.hits("/macie")[1]?.headers.get("Authorization")).toBe("Bearer tok-new");
  });

  test("a 401 is retried with a fresh token when retries remain", async () => {
    const { manager } = tokenManager(["tok-old", "tok-new"]);
    const client = new MacieClient({
      baseUrl: server.baseUrl,
      auth: manager,
      maxRetries: 2,
      baseDelayMs: 1,
      retryOn: (status, attempt) => status === 401 && attempt < 2,
    });
    server.push(
      { kind: "json", status: 401, body: { message: "expired" } },
      { kind: "json", status: 200, body: { status: "ENABLED" } }
    );
    const result = await client.getMacieSession();
    expect(result.status).toBe("ENABLED");
    const hits = server.hits("/macie");
    expect(hits[0]?.headers.get("Authorization")).toBe("Bearer tok-old");
    expect(hits[1]?.headers.get("Authorization")).toBe("Bearer tok-new");
  });

  test("the token endpoint race resolves to one issued token", async () => {
    const manager = new TokenManager({
      refresh: async (): Promise<TokenSet> => {
        const response = await fetch(`${server.baseUrl}/oauth2/token`, { method: "POST" });
        const payload = (await response.json()) as { access_token: string; expires_in: number };
        return {
          accessToken: payload.access_token,
          expiresAt: Date.now() + payload.expires_in * 1000,
        };
      },
    });
    server.push({ kind: "token", token: "tok-race", expiresInMs: 60_000, delayMs: 25 });
    const tokens = await Promise.all(Array.from({ length: 10 }, () => manager.getToken()));
    expect(new Set(tokens)).toEqual(new Set(["tok-race"]));
    expect(server.tokenRequests).toBe(1);
    expect(server.issuedTokens).toEqual(["tok-race"]);
  });

  test("a token endpoint outage surfaces as a redacted client error", async () => {
    const manager = new TokenManager({
      refresh: async (): Promise<TokenSet> => {
        throw new Error("Authorization: Bearer sk-live-SECRET-9876 rejected");
      },
    });
    const client = new MacieClient({ baseUrl: server.baseUrl, auth: manager, maxRetries: 0 });
    const error = await client.getMacieSession().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("sk-live-SECRET-9876");
    expect(message).toContain("[redacted]");
    expect(server.hits("/macie")).toHaveLength(0);
  });

  test("MCP tools inherit the managed token", async () => {
    const { manager, calls } = tokenManager(["tok-mcp"]);
    const mcp = createMcpServer(new MacieClient({ baseUrl: server.baseUrl, auth: manager }));
    server.push({ kind: "json", status: 200, body: { id: "abc" } });
    const result = await mcp.callTool("get_allow_list", { id: "abc" });
    expect(result.isError).toBeUndefined();
    expect(calls()).toBe(1);
    expect(server.hits("/allow-lists/abc")[0]?.headers.get("Authorization")).toBe("Bearer tok-mcp");
  });
});
