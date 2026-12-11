import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { json, startServer, wait, type MockHandler, type MockServer } from "./chaos-helpers";

const servers: MockServer[] = [];

function serve(handler: MockHandler): MockServer {
  const server = startServer(handler);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: OAuth refresh single-flight races", () => {
  test("eight concurrent 401s share exactly one refresh", async () => {
    let refreshes = 0;
    const server = serve((request) => {
      const auth = request.headers.get("Authorization");
      return auth === "Bearer fresh" ? json({ ok: true }) : json({ message: "expired" }, 401);
    });
    const client = new OrchidClient({
      baseUrl: server.url,
      accessToken: "stale",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await wait(25);
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.mybusinessAccountsList(),
      client.mybusinessCategoriesList(),
      client.mybusinessAttributesList(),
      client.mybusinessChainsSearch(),
      client.mybusinessAccountsLocationsReviewsList({ parent: "accounts/1/locations/2" }),
      client.mybusinessAccountsLocationsMediaList({ parent: "accounts/1/locations/2" }),
      client.mybusinessAccountsInvitationsList({ parent: "accounts/1" }),
      client.mybusinessGoogleLocationsSearch({ locationName: "Acme" }),
    ]);
    expect(results).toHaveLength(8);
    expect(refreshes).toBe(1);
    expect(server.hits()).toBe(16);
  });

  test("refreshed token is reused by later requests without a second refresh", async () => {
    let refreshes = 0;
    const server = serve((request) =>
      request.headers.get("Authorization") === "Bearer fresh" ? json({ ok: true }) : json({}, 401)
    );
    const client = new OrchidClient({
      baseUrl: server.url,
      accessToken: "stale",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: () => {
        refreshes += 1;
        return "fresh";
      },
    });
    await client.mybusinessAccountsList();
    await client.mybusinessAccountsList();
    await client.mybusinessAccountsList();
    expect(refreshes).toBe(1);
    expect(server.hits()).toBe(4);
  });

  test("a 401 without a refresh callback is not retried", async () => {
    const server = serve(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ baseUrl: server.url, accessToken: "stale", maxRetries: 3 });
    await expect(client.mybusinessAccountsList()).rejects.toThrow("HTTP 401");
    expect(server.hits()).toBe(1);
  });

  test("a failing refresh releases the mutex so the next request retries", async () => {
    let attempts = 0;
    const server = serve(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({
      baseUrl: server.url,
      accessToken: "stale",
      maxRetries: 0,
      refreshToken: () => {
        attempts += 1;
        throw new Error("refresh endpoint unavailable");
      },
    });
    await expect(client.mybusinessAccountsList()).rejects.toThrow("token refresh failed");
    await expect(client.mybusinessAccountsList()).rejects.toThrow("token refresh failed");
    expect(attempts).toBe(2);
  });

  test("concurrent refreshes see one failure each without wedging the client", async () => {
    const server = serve(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({
      baseUrl: server.url,
      accessToken: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        await wait(10);
        throw new Error("boom");
      },
    });
    const settled = await Promise.all([
      client.mybusinessAccountsList().catch((err: unknown) => err),
      client.mybusinessCategoriesList().catch((err: unknown) => err),
    ]);
    expect(settled.every((entry) => entry instanceof Error)).toBe(true);
    expect(server.hits()).toBe(2);
  });

  test("a 401 that follows a successful refresh is surfaced, not looped", async () => {
    let refreshes = 0;
    const server = serve(() => json({ message: "still unauthorized" }, 401));
    const client = new OrchidClient({
      baseUrl: server.url,
      accessToken: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: () => {
        refreshes += 1;
        return "fresh";
      },
    });
    await expect(client.mybusinessAccountsList()).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(1);
    expect(server.hits()).toBe(2);
  });

  test("a refresh returning an empty token is rejected", async () => {
    const server = serve(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({
      baseUrl: server.url,
      accessToken: "stale",
      maxRetries: 0,
      refreshToken: () => "",
    });
    await expect(client.mybusinessAccountsList()).rejects.toThrow("refresh callback returned no token");
  });

  test("MCP tool calls share the single-flight refresh across tools", async () => {
    let refreshes = 0;
    const server = serve((request) =>
      request.headers.get("Authorization") === "Bearer fresh" ? json({ ok: true }) : json({}, 401)
    );
    const mcp = createMcpServer(
      new OrchidClient({
        baseUrl: server.url,
        accessToken: "stale",
        maxRetries: 1,
        baseDelayMs: 1,
        refreshToken: async () => {
          refreshes += 1;
          await wait(15);
          return "fresh";
        },
      })
    );
    const results = await Promise.all([
      mcp.callTool("mybusiness_accounts_list", {}),
      mcp.callTool("mybusiness_chains_get", { name: "chains/1" }),
      mcp.callTool("mybusiness_media_list", { parent: "accounts/1/locations/2" }),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
  });
});
