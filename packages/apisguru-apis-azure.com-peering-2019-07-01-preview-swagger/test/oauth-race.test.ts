import { describe, expect, test } from "bun:test";
import { PeeringClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MockHttp, delay, jsonResponse } from "./mock-http";

const PEERING_PATH = { subscriptionId: "s", resourceGroupName: "rg", peeringName: "p" };

describe("chaos: single-flight OAuth refresh", () => {
  test("concurrent 401s trigger exactly one refresh", async () => {
    let token = "expired";
    let refreshes = 0;
    const server = new MockHttp((call) => {
      const header = call.headers.get("Authorization") ?? "";
      return header === `Bearer ${token}` ? jsonResponse({ name: "peeringName" }) : jsonResponse({}, 401);
    });
    const client = new PeeringClient({
      fetch: server.fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await delay(5);
        token = `fresh-${refreshes}`;
        return token;
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const results = await Promise.all([
      client.peeringsGet(PEERING_PATH),
      client.peeringsGet(PEERING_PATH),
      client.peeringsGet(PEERING_PATH),
      client.peeringsGet(PEERING_PATH),
    ]);
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(4);
    expect(results.every((entry) => entry.name === "peeringName")).toBe(true);
  });

  test("a rejected refresh is never cached as the token", async () => {
    let attempts = 0;
    const server = new MockHttp(() => jsonResponse({}, 401));
    const client = new PeeringClient({
      fetch: server.fetch,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity provider unavailable");
        }
        return "fresh-token";
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const first = await client.peeringsGet(PEERING_PATH).catch((caught: unknown) => caught);
    expect(first instanceof Error).toBe(true);
    const second = await client.peeringsGet(PEERING_PATH).catch((caught: unknown) => caught);
    expect(second instanceof Error).toBe(true);
    expect(attempts).toBeGreaterThanOrEqual(2);
  });

  test("401 without a token provider surfaces the HTTP status", async () => {
    const server = new MockHttp(() => jsonResponse({ code: "401" }, 401));
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.peeringsGet(PEERING_PATH).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).toContain("401");
    expect(server.calls).toHaveLength(1);
  });

  test("separate clients never share a token", async () => {
    const seen: string[] = [];
    const server = new MockHttp((call) => {
      seen.push(call.headers.get("Authorization") ?? "");
      return jsonResponse({ name: "peeringName" });
    });
    const clientA = new PeeringClient({ fetch: server.fetch, accessToken: "token-a" });
    const clientB = new PeeringClient({ fetch: server.fetch, accessToken: "token-b" });
    await Promise.all([clientA.peeringsGet(PEERING_PATH), clientB.peeringsGet(PEERING_PATH)]);
    expect(seen).toEqual(["Bearer token-a", "Bearer token-b"]);
  });

  test("refresh happens once before the retried requests", async () => {
    let token = "expired";
    const order: string[] = [];
    const server = new MockHttp((call) => {
      const header = call.headers.get("Authorization") ?? "";
      order.push(header);
      return header === `Bearer ${token}` ? jsonResponse({ name: "peeringName" }) : jsonResponse({}, 401);
    });
    const client = new PeeringClient({
      fetch: server.fetch,
      getAccessToken: async () => {
        order.push("refresh");
        await delay(2);
        token = "fresh";
        return token;
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await Promise.all([client.peeringsGet(PEERING_PATH), client.peeringsGet(PEERING_PATH)]);
    expect(order.filter((entry) => entry === "refresh")).toHaveLength(1);
    expect(order.filter((entry) => entry === "Bearer fresh")).toHaveLength(2);
  });

  test("MCP tools share the single flight refresh of their client", async () => {
    let token = "expired";
    let refreshes = 0;
    const server = new MockHttp((call) => {
      const header = call.headers.get("Authorization") ?? "";
      return header === `Bearer ${token}` ? jsonResponse({ name: "peeringName" }) : jsonResponse({}, 401);
    });
    const client = new PeeringClient({
      fetch: server.fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await delay(3);
        token = "fresh";
        return token;
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const mcp = createMcpServer(client);
    const results = await Promise.all([
      mcp.callTool("peerings_get", PEERING_PATH),
      mcp.callTool("peerings_get", PEERING_PATH),
      mcp.callTool("peerings_get", PEERING_PATH),
    ]);
    expect(refreshes).toBe(1);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
  });

  test("the provider is called once and the token is reused afterwards", async () => {
    let calls = 0;
    const server = new MockHttp(() => jsonResponse({ name: "peeringName" }));
    const client = new PeeringClient({
      fetch: server.fetch,
      getAccessToken: async () => {
        calls += 1;
        return "cached-token";
      },
    });
    await client.peeringsGet(PEERING_PATH);
    await client.peeringsGet(PEERING_PATH);
    expect(calls).toBe(1);
    expect(server.calls[1]?.headers.get("Authorization")).toBe("Bearer cached-token");
  });
});
