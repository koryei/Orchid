import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { CloudChannelClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer } from "./chaos-server";

const server = startChaosServer();
afterAll(() => {
  server.stop();
});

const passthrough: FetchLike = (input, init) => fetch(input, init);

beforeEach(() => {
  server.reset();
});

function mcpClient(maxRetries = 1): CloudChannelClient {
  return new CloudChannelClient({ baseUrl: server.url, fetch: passthrough, maxRetries, baseDelayMs: 1 });
}

describe("MCP transport chaos", () => {
  test("a retried tool call reports success after a transient 503", async () => {
    server.script(
      { kind: "json", status: 503, body: { error: "down" } },
      { kind: "json", status: 200, body: { entitlements: [] } }
    );
    const server_ = createMcpServer(mcpClient());
    const result = await server_.callTool("list_entitlements", { parent: "accounts/A1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"entitlements\":[]}");
    expect(server.hits).toBe(2);
  });

  test("an exhausted 429 becomes a tool error carrying the status", async () => {
    server.always({ kind: "json", status: 429, body: { error: "rate" }, headers: { "Retry-After": "0" } });
    const result = await createMcpServer(mcpClient()).callTool("list_products", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("a timeout becomes a tool error instead of hanging", async () => {
    server.always({ kind: "hang" });
    const client = new CloudChannelClient({ baseUrl: server.url, fetch: passthrough, timeoutMs: 40, maxRetries: 0 });
    const result = await createMcpServer(client).callTool("list_products", {});
    expect(result.isError).toBe(true);
  });

  test("malformed JSON becomes a tool error", async () => {
    server.script({ kind: "text", status: 200, body: "{\"broken\":" });
    const result = await createMcpServer(mcpClient(0)).callTool("list_products", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("an empty 204 body is reported as a null tool payload", async () => {
    server.script({ kind: "empty", status: 204 });
    const result = await createMcpServer(mcpClient()).callTool("delete_operation", { name: "accounts/A1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("path parameters are sent only in the path, never duplicated as query", async () => {
    server.script({ kind: "json", status: 200, body: { operations: [] } });
    const result = await createMcpServer(mcpClient()).callTool("list_operations", {
      name: "accounts/A1/customers/C1",
      filter: "BASIC",
    });
    expect(result.isError).toBeUndefined();
    expect(server.requests[0]?.path).toBe("/v1/accounts/A1/customers/C1");
    expect(server.requests[0]?.search).toBe("?filter=BASIC");
  });

  test("hostile path input is rejected by the schema before dispatch", async () => {
    const result = await createMcpServer(mcpClient()).callTool("list_operations", { name: "../../etc/passwd" });
    expect(result.isError).toBe(true);
    expect(server.hits).toBe(0);
  });

  test("unknown tools and missing path parameters stay error results", async () => {
    const mcp = createMcpServer(mcpClient());
    expect((await mcp.callTool("nope", {})).isError).toBe(true);
    expect((await mcp.callTool("list_operations", {})).isError).toBe(true);
    expect(server.hits).toBe(0);
  });
});
