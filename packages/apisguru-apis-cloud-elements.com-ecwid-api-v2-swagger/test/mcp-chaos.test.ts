import { afterAll, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { jsonReply, startServer, stopServers } from "./mock-server";

afterAll(() => {
  stopServers();
});

describe("MCP chaos behaviour", () => {
  test("every tool schema rejects unknown keys", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool schemas accept their minimal valid input", () => {
    const samples: Record<string, Record<string, unknown>> = {
      bulk_download: { objectName: "customers", format: "application/json" },
      bulk_results: { id: "1", objectName: "customers" },
      customers_create: { body: { email: "a@b.c" } },
      object_get: { objectName: "customers", objectId: "1" },
      ping: {},
    };
    for (const [name, sample] of Object.entries(samples)) {
      const entry = MCP_TOOLS.find((tool) => tool.name === name);
      expect(entry).toBeDefined();
      expect(entry?.inputSchema.safeParse(sample).success).toBe(true);
    }
  });

  test("a 429 storm is retried by the SDK behind the tool", async () => {
    const server = startServer((_request, call) =>
      call < 3 ? jsonReply({ message: "slow" }, 429, { "Retry-After": "0" }) : jsonReply({ valid: true })
    );
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.base, baseDelayMs: 1, maxRetries: 3 }));
    const ping = tools.find((entry) => entry.name === "ping");
    const result = await ping?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(server.requests).toHaveLength(3);
  });

  test("a timeout behind a tool becomes an error result, not a throw", async () => {
    const server = startServer(() => ({ status: 200, body: "{}", delayMs: 5_000 }));
    const server2 = createMcpServer(new OrchidClient({ baseUrl: server.base, timeoutMs: 20, maxRetries: 0 }));
    const result = await server2.callTool("ping", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("408");
  });

  test("malformed JSON behind a tool is reported as an error result", async () => {
    const server = startServer(() => ({ status: 200, body: "{oops" }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.base, maxRetries: 0 }));
    const objects = tools.find((entry) => entry.name === "objects_list");
    const result = await objects?.handler({});
    expect(result?.isError).toBe(true);
  });

  test("an invalid tool input never reaches the network", async () => {
    const server = startServer(() => jsonReply({}));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.base }));
    const entry = tools.find((tool) => tool.name === "customers_get");
    const result = await entry?.handler({ id: "" });
    expect(result?.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("unknown tool names are rejected by the server", async () => {
    const server = startServer(() => jsonReply({}));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.base }));
    const result = await mcp.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
