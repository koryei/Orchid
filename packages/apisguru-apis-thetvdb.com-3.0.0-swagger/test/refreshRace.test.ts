import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { json, mockServer, sleep } from "./mockServer";

describe("OAuth refresh race", () => {
  test("concurrent refreshToken calls share a single flight", async () => {
    const server = mockServer(async (request) => {
      await sleep(5);
      return json({ token: `fresh-${request.call}` });
    });
    const client = new OrchidClient({ fetch: server.fetch });
    const results = await Promise.all([client.refreshToken(), client.refreshToken(), client.refreshToken(), client.refreshToken()]);
    expect(server.requests).toHaveLength(1);
    expect(new Set(results.map((entry) => entry.token)).size).toBe(1);
  });

  test("the in-flight slot is released after a failure so a retry can start", async () => {
    const server = mockServer((request) => (request.call === 1 ? json({ Error: "expired" }, 401) : json({ token: "ok" })));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.refreshToken()).rejects.toThrow("HTTP 401");
    await expect(client.refreshToken()).resolves.toEqual({ token: "ok" });
    expect(server.requests).toHaveLength(2);
  });

  test("a second wave after completion starts a new request", async () => {
    const server = mockServer(() => json({ token: "t" }));
    const client = new OrchidClient({ fetch: server.fetch });
    await Promise.all([client.refreshToken(), client.refreshToken()]);
    await Promise.all([client.refreshToken(), client.refreshToken()]);
    expect(server.requests).toHaveLength(2);
  });

  test("concurrent refresh under a 429 retry still issues one logical call", async () => {
    const server = mockServer((request) =>
      request.call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ token: "after-retry" })
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    const [a, b] = await Promise.all([client.refreshToken(), client.refreshToken()]);
    expect(a).toEqual({ token: "after-retry" });
    expect(b).toEqual({ token: "after-retry" });
    expect(server.requests).toHaveLength(2);
  });

  test("refresh and login do not share the single-flight slot", async () => {
    const server = mockServer((request) => (request.url.pathname === "/login" ? json({ token: "login" }) : json({ token: "refresh" })));
    const client = new OrchidClient({ fetch: server.fetch });
    const [refreshed, loggedIn] = await Promise.all([client.refreshToken(), client.login({ username: "u" })]);
    expect(refreshed).toEqual({ token: "refresh" });
    expect(loggedIn).toEqual({ token: "login" });
    expect(server.requests).toHaveLength(2);
  });

  test("the MCP refresh tool reuses the same single-flight path", async () => {
    const server = mockServer(async () => {
      await sleep(5);
      return json({ token: "mcp" });
    });
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const results = await Promise.all([mcp.callTool("refresh_token", {}), mcp.callTool("refresh_token", {})]);
    expect(results.map((entry) => entry.isError)).toEqual([undefined, undefined]);
    expect(server.requests).toHaveLength(1);
  });

  test("a login response stores the token for later calls", async () => {
    const server = mockServer((request) =>
      request.url.pathname === "/login" ? json({ token: "issued" }) : json({ data: { userName: "u" } })
    );
    const client = new OrchidClient({ fetch: server.fetch });
    await client.login({ username: "u", userkey: "k" });
    await client.getUser();
    expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer issued");
  });

  test("a refresh response rotates the token used by later calls", async () => {
    const server = mockServer((request) => (request.url.pathname === "/refresh_token" ? json({ token: "rotated" }) : json({ data: [] })));
    const client = new OrchidClient({ fetch: server.fetch, token: "stale" });
    await client.refreshToken();
    await client.getLanguages();
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer stale");
    expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer rotated");
  });

  test("a token refresh race does not leak the token into results", async () => {
    const secret = "race-secret-token";
    const server = mockServer(() => json({ Error: `bad token ${secret}` }, 401));
    const client = new OrchidClient({ fetch: server.fetch, token: secret, maxRetries: 0 });
    const error = await client.refreshToken().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
    }
  });
});
