import { describe, expect, it } from "bun:test";
import { CloudIdentityClient, MCP_TOOLS, SDK_ENDPOINTS, createMcpServer, type FetchLike } from "../src/index";

/** One scripted reply of the mock transport. */
interface Reply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

/** Mock transport that cycles through replies and records query strings. */
function mockFetch(replies: Reply[]): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  let index = 0;
  const fetch: FetchLike = async (input) => {
    urls.push(input instanceof URL ? input : new URL(String(input)));
    const reply = replies[Math.min(index, replies.length - 1)] ?? {};
    index += 1;
    return new Response(reply.body ?? "", {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
    });
  };
  return { fetch, urls };
}

describe("MCP chaos handling", () => {
  it("maps a 429 storm that never recovers to an error result", async () => {
    const mock = mockFetch([{ status: 429, body: JSON.stringify({ error: "rate" }) }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("groups_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("429");
  });

  it("returns a successful result after a transient 503", async () => {
    const mock = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify({ groups: [{ name: "groups/9" }] }) },
    ]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch, baseDelayMs: 1 }));
    const result = await server.callTool("groups_list", { parent: "customers/C1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ groups: [{ name: "groups/9" }] });
  });

  it("reports malformed JSON as an error instead of throwing", async () => {
    const mock = mockFetch([{ body: "not json" }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const result = await server.callTool("devices_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  it("rejects path traversal supplied through a tool's path parameter", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const result = await server.callTool("device_users_wipe", { name: "devices/../../admin" });
    expect(result.isError).toBe(true);
    expect(mock.urls.length).toBe(0);
  });

  it("rejects oversized resource names via the Zod schema", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const result = await server.callTool("device_users_wipe", { name: "a".repeat(600) });
    expect(result.isError).toBe(true);
    expect(mock.urls.length).toBe(0);
  });

  it("rejects unknown extra input keys because schemas are strict", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const result = await server.callTool("groups_list", { unexpected: true });
    expect(result.isError).toBe(true);
    expect(mock.urls.length).toBe(0);
  });

  it("rejects a negative page size", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const result = await server.callTool("devices_list", { pageSize: -1 });
    expect(result.isError).toBe(true);
    expect(mock.urls.length).toBe(0);
  });

  it("handles an empty 204 action response as a text result", async () => {
    const mock = mockFetch([{ status: 204 }]);
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const result = await server.callTool("inbound_sso_assignments_delete", { name: "inboundSsoAssignments/1" });
    expect(result.isError).toBeUndefined();
  });

  it("exposes every tool through listTools with a usable schema", () => {
    const tools = createMcpServer(new CloudIdentityClient()).listTools();
    expect(tools.length).toBe(MCP_TOOLS.length);
    for (const entry of tools) {
      expect(entry.description.length).toBeGreaterThan(10);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  it("keeps tool names unique across the whole catalogue", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps one tool per SDK endpoint key", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method.toUpperCase()} ${tool.path}`));
    expect(toolKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(toolKeys.has(key)).toBe(true);
    }
  });
});
