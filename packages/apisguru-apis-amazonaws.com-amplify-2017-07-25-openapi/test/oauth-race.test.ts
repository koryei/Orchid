import { describe, expect, test } from "bun:test";
import { AmplifyClient, AmplifyApiError } from "../src/client";
import { callTool } from "../src/mcp";
import { TokenRefresher } from "../src/security";
import { MockServer, hangReply, jsonReply } from "./mock-server";

const APP_ID = "d1abcdefghijkl";

/** Token exchange stub that counts calls and can be made slow or failing. */
function exchange(delayMs = 5): { exchange: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    exchange: async () => {
      calls += 1;
      const issued = calls;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return `token-${issued}`;
    },
  };
}

describe("chaos: OAuth refresh races", () => {
  test("a burst of concurrent refreshes performs exactly one exchange", async () => {
    const stub = exchange();
    const refresher = new TokenRefresher(stub.exchange);

    const tokens = await Promise.all(Array.from({ length: 25 }, () => refresher.refresh()));

    expect(stub.calls()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(refresher.inFlight).toBe(false);
  });

  test("a later refresh starts a new exchange after the first settles", async () => {
    const stub = exchange(1);
    const refresher = new TokenRefresher(stub.exchange);

    const first = await refresher.refresh();
    const second = await refresher.refresh();

    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
    expect(stub.calls()).toBe(2);
  });

  test("a rejected exchange is shared by every concurrent caller and then retried", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      if (calls === 1) {
        throw new Error("exchange failed");
      }
      return "token-ok";
    });

    const results = await Promise.allSettled([refresher.refresh(), refresher.refresh()]);

    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(calls).toBe(1);
    await expect(refresher.refresh()).resolves.toBe("token-ok");
    expect(calls).toBe(2);
  });

  test("a shared exchange still settles after an unrelated abort signal fires", async () => {
    const stub = exchange(2);
    const refresher = new TokenRefresher(stub.exchange);
    const controller = new AbortController();

    const pending = refresher.refresh();
    controller.abort();

    await expect(pending).resolves.toBe("token-1");
    expect(refresher.inFlight).toBe(false);
  });

  test("client refreshToken shares one exchange across concurrent callers", async () => {
    const stub = exchange();
    const client = new AmplifyClient({ tokenExchange: stub.exchange });

    expect(client.refreshing).toBe(false);
    const pending = [client.refreshToken(), client.refreshToken(), client.refreshToken()];
    expect(client.refreshing).toBe(true);
    const tokens = await Promise.all(pending);

    expect(stub.calls()).toBe(1);
    expect(tokens).toEqual(["token-1", "token-1", "token-1"]);
    expect(client.refreshing).toBe(false);
  });

  test("client without a token exchange refuses to refresh", () => {
    const client = new AmplifyClient();
    expect(client.refreshing).toBe(false);
    expect(() => client.refreshToken()).toThrow(/No token exchange configured/);
  });
});

describe("chaos: MCP dispatch under hostile conditions", () => {
  test("a tool handler propagates a retried 503 as a success", async () => {
    const server = new MockServer().start();
    try {
      server.push(jsonReply({}, 503), jsonReply({ branches: [{ branchName: "main" }] }));
      const client = new AmplifyClient({ baseUrl: server.url });

      const res = await callTool("ListBranches", { appId: APP_ID }, client);

      expect((res as { branches?: Array<{ branchName?: string }> }).branches?.[0]?.branchName).toBe(
        "main"
      );
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("a tool handler surfaces a terminal 429 error", async () => {
    const server = new MockServer().start();
    try {
      server.setFallback(jsonReply({ message: "throttled" }, 429, { "Retry-After": "0" }));
      const client = new AmplifyClient({ baseUrl: server.url, maxRetries: 1 });

      await expect(
        callTool("GetWebhook", { webhookId: "w1" }, client)
      ).rejects.toMatchObject({ status: 429 });
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("a tool handler reports a timeout instead of hanging", async () => {
    const server = new MockServer().start();
    try {
      server.setFallback(hangReply(400));
      const client = new AmplifyClient({ baseUrl: server.url, timeoutMs: 40, maxRetries: 0 });

      await expect(callTool("GetApp", { appId: APP_ID }, client)).rejects.toThrow(/failed/);
    } finally {
      server.stop();
    }
  });

  test("an invalid tool input never reaches the network", async () => {
    const server = new MockServer().start();
    try {
      server.setFallback(jsonReply({}));
      const client = new AmplifyClient({ baseUrl: server.url });

      await expect(callTool("GetApp", { appId: "nope" }, client)).rejects.toThrow();
      await expect(callTool("ListApps", { maxResults: 500 }, client)).rejects.toThrow();
      await expect(
        callTool("UntagResource", { resourceArn: "arn:aws:amplify:x:1:apps/a", tagKeys: [] }, client)
      ).rejects.toThrow();

      expect(server.requests).toHaveLength(0);
    } finally {
      server.stop();
    }
  });

  test("an unknown tool name is rejected without a request", async () => {
    const server = new MockServer().start();
    try {
      const client = new AmplifyClient({ baseUrl: server.url });

      await expect(callTool("NoSuchTool", {}, client)).rejects.toThrow(/Unknown MCP tool/);
      expect(server.requests).toHaveLength(0);
    } finally {
      server.stop();
    }
  });
});
