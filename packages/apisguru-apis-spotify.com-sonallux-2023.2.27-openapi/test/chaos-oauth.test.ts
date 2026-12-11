import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Stateful OAuth mock: `/oauth/resource` answers 401 until the bearer token equals the currently
 * valid token, and `/oauth/token` mints a new one per refresh call (slowly, so races are real).
 */

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let validToken = "expired-token";
let refreshCalls = 0;
let seenTokens: string[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const auth = request.headers.get("Authorization") ?? "";
      if (url.pathname === "/oauth/token") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        validToken = `fresh-token-${refreshCalls}`;
        return new Response(JSON.stringify({ access_token: validToken }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      seenTokens.push(auth);
      if (auth !== `Bearer ${validToken}`) {
        return new Response(JSON.stringify({ error: { status: 401, message: "expired" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function reset(): void {
  validToken = "expired-token";
  refreshCalls = 0;
  seenTokens = [];
}

function refresh(): Promise<string> {
  return fetch(`${baseUrl}/oauth/token`)
    .then((response) => response.json() as Promise<{ access_token: string }>)
    .then((body) => body.access_token);
}

describe("OAuth refresh race", () => {
  test("concurrent 401s trigger exactly one refresh (single flight)", async () => {
    reset();
    const client = new OrchidClient({
      baseUrl,
      accessToken: "stale-token",
      maxRetries: 0,
      refreshAccessToken: refresh,
    });
    const results = await Promise.all([
      client.getAvailableMarkets(),
      client.getCurrentUsersProfile(),
      client.getUsersSavedTracks(),
      client.getAUsersAvailableDevices(),
    ]);
    expect(refreshCalls).toBe(1);
    expect(results.every((entry) => (entry as { ok?: boolean }).ok === true)).toBe(true);
    expect(new Set(seenTokens).size).toBe(2);
    expect(seenTokens.filter((token) => token === "Bearer stale-token")).toHaveLength(4);
    expect(seenTokens.filter((token) => token === "Bearer fresh-token-1")).toHaveLength(4);
  });

  test("a refreshed token is reused by later requests without another refresh", async () => {
    reset();
    const client = new OrchidClient({
      baseUrl,
      accessToken: "stale-token",
      maxRetries: 0,
      refreshAccessToken: refresh,
    });
    await client.getAvailableMarkets();
    await client.getCurrentUsersProfile();
    await client.getUsersSavedTracks();
    expect(refreshCalls).toBe(1);
  });

  test("a failing refresh surfaces a redacted ApiError and stops the retry loop", async () => {
    reset();
    const secret = "stale-token";
    let calls = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: secret,
      maxRetries: 2,
      refreshAccessToken: async () => {
        calls += 1;
        throw new Error(`refresh blew up for ${secret}`);
      },
    });
    const error = await client.getAvailableMarkets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message).toContain("[REDACTED]");
    }
    expect(calls).toBe(1);
  });

  test("after a failed refresh the next request may refresh again (no stuck promise)", async () => {
    reset();
    let calls = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: "stale-token",
      maxRetries: 0,
      refreshAccessToken: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("transient refresh failure");
        }
        return refresh();
      },
    });
    await expect(client.getAvailableMarkets()).rejects.toBeDefined();
    await expect(client.getAvailableMarkets()).resolves.toEqual({ ok: true, path: "/markets" });
    expect(calls).toBe(2);
  });

  test("a 401 after a successful refresh is not refreshed a second time", async () => {
    reset();
    let calls = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: "stale-token",
      maxRetries: 0,
      refreshAccessToken: async () => {
        calls += 1;
        return "still-wrong";
      },
    });
    const error = await client.getAvailableMarkets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toBe(1);
  });

  test("MCP tools share the single-flight refresh of their client", async () => {
    reset();
    const client = new OrchidClient({
      baseUrl,
      accessToken: "stale-token",
      maxRetries: 0,
      refreshAccessToken: refresh,
    });
    const mcp = createMcpServer(client);
    const results = await Promise.all([
      mcp.callTool("get_available_markets", {}),
      mcp.callTool("get_current_users_profile", {}),
      mcp.callTool("get_users_saved_tracks", {}),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(results[0]?.content[0]?.text).toBe('{"ok":true,"path":"/markets"}');
  });
});
