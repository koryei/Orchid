/**
 * Optional-parameter behaviour: api-version overrides, session and database
 * query parameters, repeated queryIds, and empty/oversized inputs.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  body: string | null;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

const SCOPED = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };

describe("optional query parameters", () => {
  test("per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, apiVersion: "2018-06-01" });
    await client.serversList({ subscriptionId: "sub", apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("sessionId and databaseName reach the query string when set", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.recommendedActionsListByServer({ ...SCOPED, resourceName: "adv1", sessionId: "s1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/advisors/adv1/recommendedActions");
    expect(url.searchParams.get("sessionId")).toBe("s1");
    expect(url.searchParams.has("databaseName")).toBe(false);
  });

  test("empty query values are dropped, repeated queryIds are kept", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.queryTextsListByServer({ ...SCOPED, queryIds: ["a", "b"], sessionId: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("queryIds")).toEqual(["a", "b"]);
    expect(url.searchParams.has("sessionId")).toBe(false);
  });

  test("oversized path parameters are rejected before any request", () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    expect(() => client.serversList({ subscriptionId: "x".repeat(1025) })).toThrow("Path parameter too long");
    expect(calls).toHaveLength(0);
  });

  test("dot-segment path parameters are rejected as traversal", () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    expect(() => client.serversList({ subscriptionId: ".." })).toThrow("Path traversal rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP input bounds", () => {
  test("rejects an api-version longer than 32 characters", async () => {
    const { fetch } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("servers_list", {
      subscriptionId: "sub",
      apiVersion: "v".repeat(33),
    });
    expect(result.isError).toBe(true);
  });

  test("rejects a body with a prototype-polluting key", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("servers_create", {
      ...SCOPED,
      body: JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
