import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, RitcClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer } from "./chaos-server";

const server = startChaosServer();

afterAll(() => {
  server.stop();
});

function makeClient(options: ClientOptions = {}): RitcClient {
  return new RitcClient({
    baseUrl: server.origin,
    timeoutMs: 1_000,
    maxRetries: 1,
    baseDelayMs: 1,
    ...options,
  });
}

beforeEach(() => {
  server.reset();
});

describe("malformed payloads", () => {
  test("rejects malformed JSON on a successful response", async () => {
    server.script("/admin", [{ kind: "raw", status: 200, text: "{not-json" }]);
    await expect(makeClient({ maxRetries: 0 }).admin()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text of a malformed error body", async () => {
    server.script("/admin", [{ kind: "raw", status: 500, text: "<html>boom</html>" }]);
    const error = await makeClient({ maxRetries: 0 }).admin().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("truncated JSON is rejected instead of being half-parsed", async () => {
    server.script("/apps", [{ kind: "raw", status: 200, text: "[{\"id\":\"a1\"" }]);
    await expect(makeClient({ maxRetries: 0 }).listApps()).rejects.toThrow("Malformed JSON response");
  });

  test("a JSON scalar body is returned untouched", async () => {
    server.script("/admin/ping", [{ kind: "raw", status: 200, text: "\"pong\"" }]);
    await expect(makeClient().pingRitc()).resolves.toBe("pong");
  });
});

describe("empty responses", () => {
  test("resolves to undefined for an empty 204", async () => {
    server.script("/channels/ch-1", [{ kind: "empty", status: 204 }]);
    await expect(makeClient().removeChannel("ch-1")).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("resolves to undefined for an empty 200 body", async () => {
    server.script("/admin/ping", [{ kind: "empty", status: 200 }]);
    await expect(makeClient().pingRitc()).resolves.toBeUndefined();
  });

  test("an empty 204 reaches the MCP layer as an ok result", async () => {
    server.script("/channels/ch-9", [{ kind: "empty", status: 204 }]);
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("remove_channel", { channel_id: "ch-9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });
});

describe("MCP dispatch under chaos", () => {
  test("reports an exhausted 429 as a tool error with the status", async () => {
    server.script("/channels", [
      { kind: "json", status: 429, body: { message: "slow" }, headers: { "Retry-After": "0" } },
    ]);
    const mcp = createMcpServer(makeClient({ maxRetries: 0 }));
    const result = await mcp.callTool("list_channels", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("a tool call survives a 503 retry", async () => {
    server.script("/users/u1", [
      { kind: "json", status: 503, body: { message: "down" } },
      { kind: "json", status: 200, body: { id: "u1" } },
    ]);
    const mcp = createMcpServer(makeClient({ maxRetries: 1 }));
    const result = await mcp.callTool("get_app_user", { user_id: "u1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"u1\"}");
  });

  test("a malformed tool response is surfaced as an error", async () => {
    server.script("/users/u2", [{ kind: "raw", status: 200, text: "}{" }]);
    const mcp = createMcpServer(makeClient({ maxRetries: 0 }));
    const result = await mcp.callTool("get_app_user", { user_id: "u2" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("a timed out tool call is reported as an error", async () => {
    server.script("/users/u3", [{ kind: "hang", ms: 120 }]);
    const mcp = createMcpServer(makeClient({ timeoutMs: 20, maxRetries: 0 }));
    const result = await mcp.callTool("get_app_user", { user_id: "u3" });
    expect(result.isError).toBe(true);
  });

  test("tool input is rejected before any request is made", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("get_app_user", { user_id: "" });
    expect(result.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("unknown tools report an error without touching the network", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("every MCP tool rejects unknown keys through its strict schema", async () => {
    const mcp = createMcpServer(makeClient());
    for (const tool of mcp.tools) {
      const parsed = tool.inputSchema.safeParse({ __unexpected: 1 });
      expect(parsed.success).toBe(false);
    }
  });
});
