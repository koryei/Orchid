import { describe, expect, test } from "bun:test";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { OrchidClient, type FetchLike } from "../src/client";

function staticFetch(payload: unknown, status = 200): FetchLike {
  return async () =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
}

describe("MCP result formatting", () => {
  test("successful results are serialized to a single text content block", async () => {
    const tools = createMcpTools(
      new OrchidClient({ fetch: staticFetch({ locations: [{ name: "projects/p/locations/l" }] }) })
    );
    const tool = tools.find((entry) => entry.name === "locations_list");
    if (!tool) {
      throw new Error("locations_list tool missing");
    }
    const result = await tool.handler({ name: "projects/p" });
    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({
      locations: [{ name: "projects/p/locations/l" }],
    });
  });

  test("empty successful bodies are reported as JSON null", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 200 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("operations_delete", { name: "projects/p/operations/o1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("network failures without an HTTP status omit the status prefix", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("connection reset");
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("instances_list", { parent: "projects/p/locations/l" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("connection reset");
  });

  test("tool catalogue entries mirror the server tool list", () => {
    const server = createMcpServer(new OrchidClient({ fetch: staticFetch({}) }));
    const listed = server.listTools();
    expect(listed.map((entry) => entry.name)).toEqual(server.tools.map((entry) => entry.name));
    expect(new Set(listed.map((entry) => entry.name)).size).toBe(16);
  });
});
