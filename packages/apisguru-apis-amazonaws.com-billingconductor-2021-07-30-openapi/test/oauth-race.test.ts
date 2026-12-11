import { describe, expect, test } from "bun:test";
import { BillingConductorClient } from "../src/client";
import { callTool } from "../src/mcp";
import { capture, deferred, jsonResponse, sequence, withChaos } from "./chaos-harness";

/** Counts provider invocations and hands out numbered tokens. */
function countingProvider(): { provider: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    provider: () => {
      calls += 1;
      return Promise.resolve(`token-${calls}`);
    },
    calls: () => calls,
  };
}

describe("oauth: single-flight refresh", () => {
  test("20 concurrent requests share exactly one refresh", async () => {
    const gate = deferred<string>();
    let providerCalls = 0;
    await withChaos(sequence([jsonResponse({ BillingGroups: [] })]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        tokenProvider: () => {
          providerCalls += 1;
          return gate.promise;
        },
      });
      const pending = Array.from({ length: 20 }, () => client.listBillingGroups());
      await Bun.sleep(5);
      gate.resolve("shared-token");
      await Promise.all(pending);
      expect(providerCalls).toBe(1);
      expect(server.requests).toHaveLength(20);
      for (const request of server.requests) {
        expect(request.headers.authorization).toBe("shared-token");
      }
    });
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    let providerCalls = 0;
    await withChaos(sequence([jsonResponse({ BillingGroups: [] })]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        tokenProvider: () => {
          providerCalls += 1;
          return providerCalls === 1
            ? Promise.reject(new Error("refresh failed"))
            : Promise.resolve("token-2");
        },
      });
      const first = await capture(client.listBillingGroups());
      expect(first).toBeInstanceOf(Error);
      expect((first as Error).message).toContain("refresh failed");
      await client.listBillingGroups();
      expect(providerCalls).toBe(2);
      expect(server.requests).toHaveLength(1);
      expect(server.requests[0]?.headers.authorization).toBe("token-2");
    });
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    const gate = deferred<string>();
    let providerCalls = 0;
    await withChaos(sequence([jsonResponse({})]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        tokenProvider: () => {
          providerCalls += 1;
          return gate.promise;
        },
      });
      const pending = [client.listBillingGroups(), client.listPricingPlans(), client.listPricingRules()];
      await Bun.sleep(5);
      gate.reject(new Error("provider exploded"));
      const outcomes = await Promise.all(pending.map((p) => capture(p)));
      for (const outcome of outcomes) {
        expect(outcome).toBeInstanceOf(Error);
        expect((outcome as Error).message).toContain("provider exploded");
      }
      expect(providerCalls).toBe(1);
      expect(server.requests).toHaveLength(0);
    });
  });

  test("a 401 invalidates the token so the next request refreshes again", async () => {
    const tracking = countingProvider();
    let attempt = 0;
    await withChaos(
      () => {
        attempt += 1;
        return attempt === 1 ? jsonResponse({ message: "expired" }, 401) : jsonResponse({ BillingGroups: [] });
      },
      async (server) => {
        const client = new BillingConductorClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          tokenProvider: tracking.provider,
        });
        await capture(client.listBillingGroups());
        await client.listBillingGroups();
        expect(tracking.calls()).toBe(2);
        expect(server.requests[0]?.headers.authorization).toBe("token-1");
        expect(server.requests[1]?.headers.authorization).toBe("token-2");
      }
    );
  });

  test("invalidateToken forces exactly one new refresh for the next burst", async () => {
    const tracking = countingProvider();
    await withChaos(sequence([jsonResponse({ BillingGroups: [] })]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        tokenProvider: tracking.provider,
      });
      await client.listBillingGroups();
      expect(tracking.calls()).toBe(1);
      client.invalidateToken();
      await Promise.all([client.listBillingGroups(), client.listBillingGroups()]);
      expect(tracking.calls()).toBe(2);
      expect(server.requests).toHaveLength(3);
      expect(server.requests[2]?.headers.authorization).toBe("token-2");
    });
  });

  test("writes the token to a custom auth header", async () => {
    await withChaos(sequence([jsonResponse({})]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        authHeader: "X-Amz-Security-Token",
        tokenProvider: () => Promise.resolve("session-token"),
      });
      await client.listBillingGroups();
      expect(server.requests[0]?.headers["x-amz-security-token"]).toBe("session-token");
      expect(server.requests[0]?.headers.authorization).toBeUndefined();
    });
  });

  test("rejects a token carrying CRLF before any request is sent", async () => {
    await withChaos(sequence([jsonResponse({})]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        tokenProvider: () => Promise.resolve("abc\r\nX-Injected: 1"),
      });
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect((outcome as Error).message).toMatch(/invalid token/);
      expect(server.requests).toHaveLength(0);
    });
  });

  test("rejects an empty token from the provider", async () => {
    await withChaos(sequence([jsonResponse({})]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        tokenProvider: () => Promise.resolve(""),
      });
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect(server.requests).toHaveLength(0);
    });
  });

  test("MCP handler shares the single-flight refresh across concurrent tools", async () => {
    const gate = deferred<string>();
    let providerCalls = 0;
    await withChaos(sequence([jsonResponse({ BillingGroups: [] })]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        tokenProvider: () => {
          providerCalls += 1;
          return gate.promise;
        },
      });
      const pending = [
        callTool("ListBillingGroups", {}, client),
        callTool("ListPricingPlans", {}, client),
        callTool("ListPricingRules", {}, client),
      ];
      await Bun.sleep(5);
      gate.resolve("mcp-token");
      await Promise.all(pending);
      expect(providerCalls).toBe(1);
      expect(server.requests).toHaveLength(3);
      for (const request of server.requests) {
        expect(request.headers.authorization).toBe("mcp-token");
      }
    });
  });
});
