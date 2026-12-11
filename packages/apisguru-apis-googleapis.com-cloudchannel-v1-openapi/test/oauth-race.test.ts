import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, CloudChannelClient, type FetchLike } from "../src/client";
import { startChaosServer, type Behaviour } from "./chaos-server";

const server = startChaosServer();
afterAll(() => {
  server.stop();
});

const passthrough: FetchLike = (input, init) => fetch(input, init);

beforeEach(() => {
  server.reset();
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function tokenClient(accessToken: string, maxRetries = 2): CloudChannelClient {
  return new CloudChannelClient({
    baseUrl: server.url,
    fetch: passthrough,
    accessToken,
    maxRetries,
    baseDelayMs: 1,
  });
}

function unauthorized(count: number): Behaviour[] {
  return Array.from({ length: count }, () => ({ kind: "json", status: 401, body: { error: "expired" } }));
}

describe("OAuth refresh: single-flight races", () => {
  test("eight concurrent 401s trigger exactly one refresh", async () => {
    let refreshCalls = 0;
    server.script(...unauthorized(8));
    server.always({ kind: "json", status: 200, body: { products: [] } });
    const client = tokenClient("expired-token");
    client.setRefreshHandler(async () => {
      refreshCalls += 1;
      await sleep(50);
      return "fresh-token";
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.listProducts()));
    expect(results).toHaveLength(8);
    expect(refreshCalls).toBe(1);
    expect(client.token).toBe("fresh-token");
    const authorizations = server.requests.map((request) => request.authorization);
    expect(authorizations.filter((value) => value === "Bearer expired-token")).toHaveLength(8);
    expect(authorizations.filter((value) => value === "Bearer fresh-token")).toHaveLength(8);
  });

  test("a refresh rejection is shared by every waiter and retried afterwards", async () => {
    let refreshCalls = 0;
    const client = tokenClient("expired-token");
    client.setRefreshHandler(async () => {
      refreshCalls += 1;
      await sleep(10);
      if (refreshCalls === 1) {
        throw new Error("refresh endpoint unavailable");
      }
      return "fresh-token";
    });
    const first = await Promise.allSettled(Array.from({ length: 4 }, () => client.refreshAccessToken()));
    expect(first.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(await client.refreshAccessToken()).toBe("fresh-token");
    expect(refreshCalls).toBe(2);
  });

  test("a refresh returning CRLF or an empty token is rejected and never used", async () => {
    server.always({ kind: "json", status: 401, body: { error: "expired" } });
    const crlf = tokenClient("expired-token");
    crlf.setRefreshHandler(async () => "bad\r\nX-Evil: 1");
    await expect(crlf.refreshAccessToken()).rejects.toThrow("invalid access token");
    expect(crlf.token).toBe("expired-token");
    const empty = tokenClient("expired-token");
    empty.setRefreshHandler(async () => "");
    await expect(empty.refreshAccessToken()).rejects.toThrow("invalid access token");
  });

  test("refresh without a registered handler fails loudly", async () => {
    const client = tokenClient("expired-token");
    await expect(client.refreshAccessToken()).rejects.toThrow("No OAuth refresh handler registered");
  });

  test("a 401 without a refresh handler is not retried", async () => {
    server.always({ kind: "json", status: 401, body: { error: "no credentials" } });
    const client = tokenClient("stale-token", 3);
    const error = await client.listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.hits).toBe(1);
  });

  test("sequential refreshes after the first resolves fetch a new token each time", async () => {
    let refreshCalls = 0;
    const client = tokenClient("expired-token");
    client.setRefreshHandler(async () => {
      refreshCalls += 1;
      return `token-${refreshCalls}`;
    });
    expect(await client.refreshAccessToken()).toBe("token-1");
    expect(await client.refreshAccessToken()).toBe("token-2");
    expect(client.token).toBe("token-2");
  });

  test("a refreshed token is reused by later calls in the same flight", async () => {
    server.script(
      { kind: "json", status: 401, body: { error: "expired" } },
      { kind: "json", status: 200, body: { products: [] } }
    );
    const client = tokenClient("expired-token");
    client.setRefreshHandler(async () => "fresh-token");
    const result = await client.listProducts();
    expect(result).toEqual({ products: [] });
    expect(server.requests[0]?.authorization).toBe("Bearer expired-token");
    expect(server.requests[1]?.authorization).toBe("Bearer fresh-token");
  });

  test("a 401 during a retry storm does not leak the stale bearer token", async () => {
    server.script(
      { kind: "json", status: 503, body: { error: "down" } },
      { kind: "json", status: 401, body: { error: "expired" } },
      { kind: "json", status: 200, body: { ok: true } }
    );
    const client = tokenClient("expired-token", 3);
    client.setRefreshHandler(async () => "fresh-token");
    await client.listCustomers({ parent: "accounts/A1" });
    const authorizations = server.requests.map((request) => request.authorization);
    expect(authorizations[0]).toBe("Bearer expired-token");
    expect(authorizations[1]).toBe("Bearer expired-token");
    expect(authorizations[2]).toBe("Bearer fresh-token");
  });
});
