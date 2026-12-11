import { afterEach, describe, expect, test } from "bun:test";
import { DocspringClient, type TokenProvider } from "../../src/client";
import { createMcpServer } from "../../src/mcp";
import {
  createChaosTokenProvider,
  isTokenPath,
  startChaosServer,
  type ChaosServer,
} from "./mock-server";

let active: ChaosServer | null = null;

function serve(script: Parameters<typeof startChaosServer>[0] = () => undefined): ChaosServer {
  active = startChaosServer(script);
  return active;
}

afterEach(() => {
  active?.stop();
  active = null;
});

/** Provider whose refresh resolves only when `release()` is called. */
function deferredProvider(): TokenProvider & {
  readonly calls: () => number;
  readonly release: () => void;
} {
  let calls = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    calls: () => calls,
    release: () => release(),
    getToken: async () => {
      calls += 1;
      await gate;
      return "tok_deferred";
    },
  };
}

describe("OAuth refresh race: single-flight collapse", () => {
  test("eight concurrent requests collapse into one token refresh", async () => {
    const server = serve();
    const provider = createChaosTokenProvider(server.baseUrl, globalThis.fetch, { delayMs: 10 });
    const client = new DocspringClient({ baseUrl: server.baseUrl, authProvider: provider });
    await Promise.all(Array.from({ length: 8 }, () => client.testAuthentication()));
    expect(provider.refreshes()).toBe(1);
    expect(server.tokenRequests()).toBe(1);
    const authorized = server.requests.filter((request) => !isTokenPath(request.pathname));
    expect(authorized).toHaveLength(8);
    const headers = authorized.map((request) => request.headers.get("Authorization") ?? "");
    expect(new Set(headers).size).toBe(1);
    expect(headers[0]?.startsWith("Bearer tok_chaos_1_")).toBe(true);
    expect(headers[0]).not.toContain("Basic");
  });

  test("a burst arriving while a refresh is in flight never mints a second token", async () => {
    const server = serve();
    const provider = deferredProvider();
    const client = new DocspringClient({ baseUrl: server.baseUrl, authProvider: provider });
    const first = client.testAuthentication();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5);
    });
    const rest = Array.from({ length: 5 }, () => client.testAuthentication());
    expect(provider.calls()).toBe(1);
    provider.release();
    await Promise.all([first, ...rest]);
    expect(provider.calls()).toBe(1);
    expect(server.requests).toHaveLength(6);
  });

  test("a later wave refreshes again once the in-flight token settles", async () => {
    const server = serve();
    const provider = createChaosTokenProvider(server.baseUrl, globalThis.fetch, { delayMs: 5 });
    const client = new DocspringClient({ baseUrl: server.baseUrl, authProvider: provider });
    await Promise.all([client.testAuthentication(), client.testAuthentication()]);
    expect(provider.refreshes()).toBe(1);
    await client.testAuthentication();
    expect(provider.refreshes()).toBe(2);
  });

  test("a failed refresh is shared by every waiter and does not leak a token", async () => {
    let attempts = 0;
    const provider: TokenProvider = {
      getToken: async () => {
        attempts += 1;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5);
        });
        throw new Error("token endpoint unavailable");
      },
    };
    const server = serve();
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      authProvider: provider,
      maxRetries: 0,
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        client.testAuthentication().then(
          () => "ok",
          (error: unknown) => (error instanceof Error ? error.message : "unknown")
        )
      )
    );
    expect(results).toEqual([
      "token endpoint unavailable",
      "token endpoint unavailable",
      "token endpoint unavailable",
      "token endpoint unavailable",
    ]);
    expect(attempts).toBe(1);
    expect(server.requests).toHaveLength(0);
  });

  test("the lock is released after a failure so the next call can refresh", async () => {
    let attempts = 0;
    const provider: TokenProvider = {
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("cold start");
        }
        return "tok_recovered";
      },
    };
    const server = serve();
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      authProvider: provider,
      maxRetries: 0,
    });
    await expect(client.testAuthentication()).rejects.toThrow("cold start");
    await client.testAuthentication();
    expect(attempts).toBe(2);
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer tok_recovered");
  });

  test("concurrent requests during a 429 retry keep a single token per wave", async () => {
    let refreshes = 0;
    const provider: TokenProvider = {
      getToken: async () => {
        refreshes += 1;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5);
        });
        return `tok_wave_${refreshes}`;
      },
    };
    const server = serve((_request, call) =>
      call === 1
        ? {
            kind: "json",
            status: 429,
            body: { message: "slow down" },
            headers: { "Retry-After": "0" },
          }
        : { kind: "json", status: 200, body: { status: "success" } }
    );
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      authProvider: provider,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await Promise.all([client.testAuthentication(), client.testAuthentication()]);
    const attempts = server.requests.filter((request) => !isTokenPath(request.pathname));
    // Two initial calls plus exactly one retry of the rate-limited call.
    expect(attempts).toHaveLength(3);
    // Never more than one refresh per wave: 1 initial + 1 after the 429.
    expect(refreshes).toBeLessThanOrEqual(2);
    const headers = attempts.map((request) => request.headers.get("Authorization") ?? "");
    expect(headers.every((header) => header.startsWith("Bearer tok_wave_"))).toBe(true);
  });

  test("a token containing CRLF is refused before any request is sent", async () => {
    const server = serve();
    const provider: TokenProvider = { getToken: async () => "tok\r\nX-Injected: 1" };
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      authProvider: provider,
      maxRetries: 0,
    });
    await expect(client.testAuthentication()).rejects.toThrow("invalid token");
    expect(server.requests).toHaveLength(0);
  });

  test("an empty token is refused before any request is sent", async () => {
    const server = serve();
    const provider: TokenProvider = { getToken: async () => "" };
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      authProvider: provider,
      maxRetries: 0,
    });
    await expect(client.testAuthentication()).rejects.toThrow("invalid token");
    expect(server.requests).toHaveLength(0);
  });

  test("concurrent MCP tool calls also collapse into one refresh", async () => {
    const server = serve();
    const provider = createChaosTokenProvider(server.baseUrl, globalThis.fetch, { delayMs: 10 });
    const mcp = createMcpServer(
      new DocspringClient({ baseUrl: server.baseUrl, authProvider: provider })
    );
    const results = await Promise.all([
      mcp.callTool("test_authentication", {}),
      mcp.callTool("test_authentication", {}),
      mcp.callTool("get_presign_url", {}),
      mcp.callTool("list_folders", {}),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(provider.refreshes()).toBe(1);
  });
});
