import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools, MCP_TOOLS } from "../src/mcp";
import { jsonResponse, startMockServer, type MockServer } from "./chaos_server";

const STORY_ID = "11111111-1111-4111-8111-111111111111";
const servers: MockServer[] = [];

function server(handler: Parameters<typeof startMockServer>[0]): MockServer {
  const started = startMockServer(handler);
  servers.push(started);
  return started;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: MCP dispatch under failure", () => {
  test("a 429 that clears is retried transparently by the tool handler", async () => {
    const mock = server((_request, _url, count) =>
      count === 1 ? jsonResponse({ detail: "slow" }, 429, { "Retry-After": "0" }) : jsonResponse([{ id: "pt-1" }])
    );
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 1, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "story_permission_types_get");
    if (!tool) {
      throw new Error("permission types tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([{ id: "pt-1" }]));
    expect(mock.requests).toHaveLength(2);
  });

  test("an exhausted outage becomes a status-prefixed MCP error result", async () => {
    const mock = server(() => jsonResponse({ detail: "down" }, 503));
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }));
    const result = await serverInstance.callTool("story_id_get", { id: STORY_ID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("malformed JSON surfaces as an MCP error rather than a crash", async () => {
    const mock = server(() => new Response("{oops", { status: 200, headers: { "Content-Type": "application/json" } }));
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }));
    const result = await serverInstance.callTool("get_environment", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("invalid tool input is rejected before any request is sent", async () => {
    const mock = server(() => jsonResponse({ id: STORY_ID }));
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const missing = await serverInstance.callTool("story_id_get", {});
    expect(missing.isError).toBe(true);
    const wrongType = await serverInstance.callTool("story_id_get", { id: 42 });
    expect(wrongType.isError).toBe(true);
    const extra = await serverInstance.callTool("story_id_get", { id: STORY_ID, ghost: true });
    expect(extra.isError).toBe(true);
    expect(mock.requests).toHaveLength(0);
  });

  test("a 204 void tool reports OK", async () => {
    const mock = server(() => new Response(null, { status: 204 }));
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const result = await serverInstance.callTool("story_id_delete", { id: STORY_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("the file download tool summarises an empty blob", async () => {
    const mock = server(() => new Response(null, { status: 204 }));
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const result = await serverInstance.callTool("story_id_file_ooxmlautomationid_get", {
      id: STORY_ID,
      ooxml_automation_id: "ooxml-1",
    });
    expect(result.isError).toBeUndefined();
    const summary = JSON.parse(result.content[0]?.text ?? "{}") as { size: number; contentType: string };
    expect(summary.size).toBe(0);
    expect(summary.contentType).toBe("");
  });

  test("every tool schema rejects an unknown field", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ unknown_chaos_field: 1 });
      expect(parsed.success).toBe(false);
    }
  });
});
