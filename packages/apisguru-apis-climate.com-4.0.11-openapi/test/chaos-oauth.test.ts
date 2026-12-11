import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { jsonResponse, mockClient, startMockServer, wait, type MockServer } from "./chaos-helpers";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function serve(handler: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(handler);
  servers.push(server);
  return server;
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const server = serve(() => jsonResponse({ results: [] }));
    const client = mockClient(server.url, {
      tokenProvider: async () => {
        refreshes += 1;
        await wait(20);
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.fetchFields(),
      client.fetchOperations(),
      client.fetchAllFields(),
      client.fetchFieldById("field-1"),
      client.fetchUploadStatusById("upload-1"),
    ]);
    expect(refreshes).toBe(1);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 triggers exactly one refresh for a burst of failing requests", async () => {
    let refreshes = 0;
    const server = serve((request) =>
      request.headers.get("Authorization") === "Bearer fresh"
        ? jsonResponse({ results: [] })
        : jsonResponse({ message: "expired" }, 401)
    );
    const client = mockClient(server.url, {
      accessToken: "stale",
      tokenProvider: async () => {
        refreshes += 1;
        await wait(10);
        return "fresh";
      },
    });
    await Promise.all([client.fetchFields(), client.fetchFields(), client.fetchFields()]);
    expect(refreshes).toBe(1);
    expect(client.currentToken).toBe("fresh");
    const authorized = server.calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh");
    expect(authorized.length).toBe(3);
  });

  test("does not retry a 401 twice when the refreshed token is still rejected", async () => {
    const server = serve(() => jsonResponse({ message: "denied" }, 401));
    let refreshes = 0;
    const client = mockClient(server.url, {
      accessToken: "stale",
      maxRetries: 3,
      tokenProvider: async () => {
        refreshes += 1;
        return "still-bad";
      },
    });
    await expect(client.fetchFields()).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(1);
    expect(server.calls).toHaveLength(2);
  });

  test("a failing refresh rejects every waiting caller and clears the lock", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      maxRetries: 0,
      fetch: async () => jsonResponse({ results: [] }),
      tokenProvider: async () => {
        attempts += 1;
        await wait(5);
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    const results = await Promise.allSettled([client.fetchFields(), client.fetchFields()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.fetchFields()).resolves.toEqual({ results: [] });
    expect(attempts).toBe(2);
    expect(client.currentToken).toBe("recovered");
  });

  test("refreshToken without a provider rejects instead of hanging", async () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1" });
    await expect(client.refreshToken()).rejects.toThrow("No token provider configured");
  });

  test("rejects a token containing a CRLF header injection", async () => {
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      fetch: async () => jsonResponse({ results: [] }),
      tokenProvider: async () => "good\r\nX-Injected: 1",
    });
    await expect(client.fetchFields()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("an API key header coexists with the refreshed bearer token", async () => {
    const server = serve(() => jsonResponse({ results: [] }));
    const client = mockClient(server.url, {
      apiKey: "partner-key",
      tokenProvider: async () => "oauth-token",
    });
    await client.fetchFields();
    expect(server.calls[0]?.headers.get("X-Api-Key")).toBe("partner-key");
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });
});
