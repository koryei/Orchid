import { describe, expect, test } from "bun:test";
import { FlickrClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const okFetch: FetchLike = async () => new Response(JSON.stringify({ stat: "ok" }), { status: 200 });

describe("MCP tool edge cases", () => {
  test("rejects missing required fields and unknown extras", async () => {
    const tools = createMcpTools(new FlickrClient({ fetch: okFetch }));
    const photoInfo = tools.find((entry) => entry.name === "get_photo_info");
    if (!photoInfo) {
      throw new Error("get_photo_info tool missing");
    }
    expect(photoInfo.inputSchema.safeParse({}).success).toBe(false);
    expect(photoInfo.inputSchema.safeParse({ photo_id: "abc" }).success).toBe(false);
    expect(photoInfo.inputSchema.safeParse({ photo_id: "1", extra: true }).success).toBe(false);
    expect(photoInfo.inputSchema.safeParse({ photo_id: "1" }).success).toBe(true);
    const missing = await photoInfo.handler({});
    expect(missing.isError).toBe(true);
  });

  test("upload schema requires a Blob photo payload", async () => {
    const tools = createMcpTools(new FlickrClient({ fetch: okFetch }));
    const upload = tools.find((entry) => entry.name === "upload_photo");
    if (!upload) {
      throw new Error("upload_photo tool missing");
    }
    expect(upload.inputSchema.safeParse({ photo: "not-a-blob" }).success).toBe(false);
    expect(upload.inputSchema.safeParse({ photo: new Blob([new Uint8Array([1])]) }).success).toBe(true);
  });

  test("every tool has a unique name and a non-empty description", () => {
    const tools = createMcpTools(new FlickrClient({ fetch: okFetch }));
    const names = tools.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(tools.every((tool) => tool.description.length > 0)).toBe(true);
    expect(tools.every((tool) => tool.operationId.length > 0)).toBe(true);
  });

  test("callTool forwards schema-validated input to the handler", async () => {
    const client = new FlickrClient({ fetch: okFetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_photo_licenses", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"stat":"ok"}');
  });
});
