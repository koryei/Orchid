import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { jsonBody, liveClient, startMock, type MockServer } from "./chaos-helpers";

let running: MockServer | undefined;

afterEach(async () => {
  if (running !== undefined) {
    await running.close();
    running = undefined;
  }
});

describe("chaos: MCP tool dispatch", () => {
  test("every tool schema is strict and rejects unknown keys", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ __unexpected: 1 }).success).toBe(false);
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("path parameters are required by generated schemas", () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => new Response("{}") }));
    const tool = server.tools.find((entry) => entry.name === "get_track");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ track_id: 0 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ track_id: 4 }).success).toBe(true);
  });

  test("empty 204 responses still produce a text content block", async () => {
    running = await startMock([{ status: 204 }]);
    const tools = createMcpTools(liveClient(running.url, { maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "delete_track");
    if (tool === undefined) {
      throw new Error("delete_track tool missing");
    }
    const result = await tool.handler({ track_id: 12 });
    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    expect(typeof result.content[0]?.text).toBe("string");
    expect(result.content[0]?.text).toBe("null");
  });

  test("HTTP errors are reported with their status prefix", async () => {
    running = await startMock([{ status: 503, body: jsonBody({ code: 503, message: "down" }) }]);
    const server = createMcpServer(liveClient(running.url, { baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("get_me", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(running.requests).toBe(1);
  });

  test("malformed JSON surfaces as a tool error", async () => {
    running = await startMock([{ status: 200, body: "{oops" }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    const result = await server.callTool("get_track", { track_id: 1 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("invalid input never reaches the network", async () => {
    running = await startMock([{ status: 200, body: jsonBody({}) }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    const result = await server.callTool("search_tracks", { limit: 5000 });
    expect(result.isError).toBe(true);
    expect(running.requests).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => new Response("[]") }));
    const result = await server.callTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools mirrors the tool catalogue", () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => new Response("[]") }));
    expect(server.listTools()).toHaveLength(server.tools.length);
    expect(server.version).toBe("1.0.0");
  });

  test("a 429 storm through the MCP layer still resolves", async () => {
    running = await startMock([
      { status: 429, body: jsonBody({ code: 429 }), headers: { "Retry-After": "0.01" } },
      { status: 200, body: jsonBody({ id: 2, username: "survivor" }) },
    ]);
    const server = createMcpServer(liveClient(running.url, { baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("get_user", { user_id: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("survivor");
    expect(running.requests).toBe(2);
  });

  test("concurrent tool calls stay isolated", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ id: 1, title: "t" }) }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    const results = await Promise.all(
      Array.from({ length: 6 }, (_entry, index) => server.callTool("get_track", { track_id: index + 1 }))
    );
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(running.requests).toBe(6);
  });

  test("upload_track forwards multipart form fields", async () => {
    running = await startMock([{ status: 201, body: jsonBody({ id: 3, kind: "track" }) }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    const result = await server.callTool("upload_track", { "track[title]": "chaos", "track[sharing]": "private" });
    expect(result.isError).toBeUndefined();
    expect(running.seen[0]).toBe("POST /tracks");
  });
});
