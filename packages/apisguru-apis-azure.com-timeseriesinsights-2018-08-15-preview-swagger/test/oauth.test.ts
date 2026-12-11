import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { type ChaosServer, jsonResponse, startChaosServer } from "./chaos-server";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RG = "rg1";
const ENV_NAME = "env1";
const ENVIRONMENT = { kind: "Standard", location: "West US", name: ENV_NAME, sku: { capacity: 1, name: "S1" } };
const PARAMS = { resourceGroupName: RG, environmentName: ENV_NAME } as const;

let server: ChaosServer;

beforeEach(() => {
  server = startChaosServer();
});

afterEach(() => {
  server.stop();
});

function delayedTokenProvider(delayMs: number): { provider: () => Promise<string>; refreshes: () => number } {
  let refreshes = 0;
  return {
    provider: async () => {
      refreshes += 1;
      const issued = refreshes;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return `token-${issued}`;
    },
    refreshes: () => refreshes,
  };
}

describe("OAuth refresh races", () => {
  test("single-flights concurrent refreshes into one token request", async () => {
    const tokens = delayedTokenProvider(15);
    server.enqueue(...Array.from({ length: 8 }, () => jsonResponse(ENVIRONMENT)));
    const client = new OrchidClient({
      accessToken: tokens.provider,
      baseUrl: server.baseUrl,
      subscriptionId: SUB_ID,
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.getEnvironment(PARAMS)));
    expect(results).toHaveLength(8);
    expect(tokens.refreshes()).toBe(1);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("reuses the settled token until a 401 invalidates it", async () => {
    const tokens = delayedTokenProvider(1);
    server.enqueue(jsonResponse(ENVIRONMENT), jsonResponse(ENVIRONMENT), jsonResponse({}, 401), jsonResponse(ENVIRONMENT));
    const client = new OrchidClient({ accessToken: tokens.provider, baseUrl: server.baseUrl, subscriptionId: SUB_ID });
    await client.getEnvironment(PARAMS);
    await client.getEnvironment(PARAMS);
    expect(tokens.refreshes()).toBe(1);
    await client.getEnvironment(PARAMS);
    expect(tokens.refreshes()).toBe(2);
    expect(server.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("re-fetches the token exactly once after a 401 and retries", async () => {
    const tokens = delayedTokenProvider(1);
    server.enqueue(jsonResponse({ code: "ExpiredAuthenticationToken" }, 401), jsonResponse(ENVIRONMENT));
    const client = new OrchidClient({ accessToken: tokens.provider, baseUrl: server.baseUrl, subscriptionId: SUB_ID });
    const result = await client.getEnvironment(PARAMS);
    expect(result.name).toBe(ENV_NAME);
    expect(tokens.refreshes()).toBe(2);
    expect(server.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("does not loop forever when the refreshed token is still rejected", async () => {
    const tokens = delayedTokenProvider(1);
    server.enqueue(jsonResponse({ code: "Unauthorized" }, 401), jsonResponse({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ accessToken: tokens.provider, baseUrl: server.baseUrl, subscriptionId: SUB_ID });
    const error = await client.getEnvironment(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(tokens.refreshes()).toBe(2);
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry a 401 for a static token", async () => {
    server.enqueue(jsonResponse({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ accessToken: "static", baseUrl: server.baseUrl, subscriptionId: SUB_ID });
    await expect(client.getEnvironment(PARAMS)).rejects.toThrow("HTTP 401");
    expect(server.calls).toHaveLength(1);
  });

  test("a rejected refresh propagates and is retried by the next request", async () => {
    let attempts = 0;
    server.enqueue(jsonResponse(ENVIRONMENT));
    const client = createClient({
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-recovered";
      },
      baseUrl: server.baseUrl,
      maxRetries: 0,
      subscriptionId: SUB_ID,
    });
    await expect(client.getEnvironment(PARAMS)).rejects.toThrow("refresh failed");
    const result = await client.getEnvironment(PARAMS);
    expect(result.name).toBe(ENV_NAME);
    expect(attempts).toBe(2);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer token-recovered");
  });

  test("many concurrent 401s share one refresh", async () => {
    const tokens = delayedTokenProvider(10);
    server.enqueue(
      jsonResponse({}, 401),
      jsonResponse({}, 401),
      jsonResponse({}, 401),
      jsonResponse(ENVIRONMENT),
      jsonResponse(ENVIRONMENT),
      jsonResponse(ENVIRONMENT)
    );
    const client = new OrchidClient({
      accessToken: tokens.provider,
      baseUrl: server.baseUrl,
      maxRetries: 0,
      subscriptionId: SUB_ID,
    });
    await Promise.all(Array.from({ length: 3 }, () => client.getEnvironment(PARAMS)));
    expect(server.calls).toHaveLength(6);
    expect(tokens.refreshes()).toBe(2);
    const distinct = new Set(server.calls.map((call) => call.headers.get("Authorization")));
    expect(distinct).toEqual(new Set(["Bearer token-1", "Bearer token-2"]));
  });

  test("rejects header injection from a hostile token", async () => {
    server.enqueue(jsonResponse(ENVIRONMENT));
    const client = new OrchidClient({
      accessToken: "evil\r\nX-Injected: 1",
      baseUrl: server.baseUrl,
      subscriptionId: SUB_ID,
    });
    await expect(client.getEnvironment(PARAMS)).rejects.toThrow("CRLF");
    expect(server.calls).toHaveLength(0);
  });

  test("MCP tool surfaces an exhausted 429 as an error result", async () => {
    server.enqueue(jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const mcp = createMcpServer(
      new OrchidClient({ baseDelayMs: 1, baseUrl: server.baseUrl, maxRetries: 0, subscriptionId: SUB_ID })
    );
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    server.enqueue(new Response("{oops", { status: 200 }));
    const mcp = createMcpServer(
      new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0, subscriptionId: SUB_ID })
    );
    const result = await mcp.callTool("environments_list_by_subscription", { subscriptionId: SUB_ID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
