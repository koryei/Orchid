import { describe, expect, test } from "bun:test";
import { FrontDoorClient, type FetchLike } from "../src/client";
import { ROUTES } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, toolName } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FD = "frontDoor1";

function jsonFetch(body: unknown, status = 200): FetchLike {
  return async () =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const PARAM_VALUES: Record<string, string> = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  frontDoorName: FD,
  frontendEndpointName: "fe1",
  rulesEngineName: "re1",
};

/** Path parameters of a route template, filled with realistic values. */
function routeInput(path: string): Record<string, string> {
  const input: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    input[name] = PARAM_VALUES[name] ?? "value";
  }
  return input;
}

describe("MCP chaos edge cases", () => {
  test("every tool schema rejects a payload with an unknown field", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ nope: 1 }).success).toBe(false);
      expect(tool.name).toBe(toolName(tool.operationId));
      expect(tool.description.startsWith(tool.operationId)).toBe(true);
    }
  });

  test("every tool schema accepts its own path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const input = routeInput(tool.path);
      const parsed = tool.inputSchema.safeParse(input);
      expect(parsed.success || tool.inputSchema.safeParse({ ...input, body: {} }).success).toBe(true);
    }
  });

  test("every tool handler dispatches to the SDK for its own route", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      seen.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const server = createMcpServer(new FrontDoorClient({ fetch: fetchImpl, subscriptionId: SUB }));
    for (const route of ROUTES) {
      const base = routeInput(route.path);
      const name = toolName(route.operationId);
      const tool = MCP_TOOLS.find((entry) => entry.operationId === route.operationId);
      expect(tool).toBeDefined();
      const input = tool?.inputSchema.safeParse(base).success ? base : { ...base, body: {} };
      expect(server.listTools().some((entry) => entry.name === name)).toBe(true);
      const result = await server.callTool(name, input);
      expect(result.isError).toBeUndefined();
    }
    expect(seen).toHaveLength(ROUTES.length);
  });

  test("a handler reports a 500 failure as an error result", async () => {
    const server = createMcpServer(
      new FrontDoorClient({ fetch: jsonFetch({ code: "Internal" }, 500), subscriptionId: SUB, maxRetries: 0 })
    );
    const result = await server.callTool("front_doors_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("a handler reports a network failure without a status prefix", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("connection reset");
    };
    const server = createMcpServer(new FrontDoorClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 }));
    const result = await server.callTool("front_doors_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("connection reset");
  });

  test("an invalid path parameter is rejected by the schema", async () => {
    const server = createMcpServer(new FrontDoorClient({ fetch: jsonFetch({}), subscriptionId: SUB }));
    const result = await server.callTool("front_doors_get", { resourceGroupName: "", frontDoorName: FD });
    expect(result.isError).toBe(true);
  });

  test("callTool is case sensitive on tool names", async () => {
    const server = createMcpServer(new FrontDoorClient({ fetch: jsonFetch({}), subscriptionId: SUB }));
    const result = await server.callTool("Front_Doors_List", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
