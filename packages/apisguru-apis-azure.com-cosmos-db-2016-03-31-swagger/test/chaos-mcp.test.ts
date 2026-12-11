import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer, json, hangUntilAborted } from "./chaos-server";

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };

describe("MCP chaos behaviour", () => {
  test("a 429 storm is reported as a tool error after retries", async () => {
    const server = startChaosServer(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
      const result = await mcp.callTool("database_accounts_get", scope);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("429:")).toBe(true);
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("a 503 outage that recovers returns text content", async () => {
    const server = startChaosServer((_req, call) => (call === 1 ? json({}, 503) : json({ name: "ddb1" })));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 }));
      const result = await mcp.callTool("database_accounts_get", scope);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("{\"name\":\"ddb1\"}");
    } finally {
      server.stop();
    }
  });

  test("a timeout surfaces as a tool error", async () => {
    const server = startChaosServer((request) => hangUntilAborted(request));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 0 }));
      const result = await mcp.callTool("database_accounts_get", scope);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.length).toBeGreaterThan(0);
    } finally {
      server.stop();
    }
  });

  test("malformed JSON is surfaced as a tool error", async () => {
    const server = startChaosServer(() => new Response("{oops", { status: 200 }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
      const result = await mcp.callTool("database_accounts_get", scope);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Malformed JSON response");
    } finally {
      server.stop();
    }
  });

  test("an empty 204 becomes an accepted status payload", async () => {
    const server = startChaosServer(() => new Response(null, { status: 204 }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
      const result = await mcp.callTool("database_accounts_delete", scope);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("{\"status\":\"accepted\"}");
    } finally {
      server.stop();
    }
  });

  test("an invalid account name is rejected before any HTTP call", async () => {
    const server = startChaosServer(() => json({}));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
      const result = await mcp.callTool("database_accounts_get", { ...scope, accountName: "Bad_Name" });
      expect(result.isError).toBe(true);
      expect(server.requests).toHaveLength(0);
    } finally {
      server.stop();
    }
  });

  test("path traversal in a path parameter stays on the mock origin", async () => {
    const server = startChaosServer(() => json({ value: [] }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
      const result = await mcp.callTool("database_accounts_get_table", {
        ...scope,
        tableName: "../../../../evil",
      });
      expect(result.isError).toBeUndefined();
      expect(server.requests[0]?.path.startsWith("/subscriptions/subid/")).toBe(true);
      expect(server.requests[0]?.path.includes("evil")).toBe(true);
      expect(server.requests[0]?.path.includes("/../../")).toBe(false);
    } finally {
      server.stop();
    }
  });

  test("a __proto__ key in the tool input is rejected and pollutes nothing", async () => {
    const server = startChaosServer(() => json({ name: "ddb1" }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
      const hostile = JSON.parse(
        '{"__proto__":{"polluted":true},"subscriptionId":"subid","resourceGroupName":"rg1","accountName":"ddb1"}'
      ) as Record<string, unknown>;
      const result = await mcp.callTool("database_accounts_get", hostile);
      expect(result.isError).toBe(true);
      expect(server.requests).toHaveLength(0);
      const probe = {} as Record<string, unknown>;
      expect(probe.polluted).toBeUndefined();
    } finally {
      server.stop();
    }
  });

  test("a polluted body payload does not alter request parameters", async () => {
    const server = startChaosServer(() => json({ name: "ddb1" }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
      const body = JSON.parse('{"__proto__":{"api-version":"evil"},"location":"West US"}') as Record<string, unknown>;
      const result = await mcp.callTool("database_accounts_create_or_update", { ...scope, body });
      expect(result.isError).toBeUndefined();
      expect(server.requests[0]?.query.get("api-version")).toBe("2016-03-31");
      expect(server.requests[0]?.query.has("location")).toBe(false);
    } finally {
      server.stop();
    }
  });

  test("CRLF injection through a path parameter is percent-encoded", async () => {
    const server = startChaosServer(() => json({ value: [] }));
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
      await mcp.callTool("database_accounts_get_table", { ...scope, tableName: "t1\r\nX-Injected: 1" });
      const recorded = server.requests[0];
      expect(recorded?.headers.get("X-Injected")).toBeNull();
      expect(recorded?.path.includes("%0D%0A")).toBe(true);
    } finally {
      server.stop();
    }
  });
});
