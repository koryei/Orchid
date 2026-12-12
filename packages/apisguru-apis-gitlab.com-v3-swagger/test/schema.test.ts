/**
 * Generated MCP schemas, checked across the whole endpoint table.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const PLACEHOLDER = /\{([^}]+)\}/g;

function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function pollutedInput(): Record<string, unknown> {
  return JSON.parse('{"query":{"__proto__":"x"}}') as Record<string, unknown>;
}

function schemaMismatch(): string {
  for (const tool of createMcpTools(new OrchidClient())) {
    const names = pathParams(tool.path);
    const full: Record<string, string> = {};
    for (const name of names) {
      full[name] = "value";
    }
    const extras: Record<string, unknown> = {};
    if (!names.includes("query")) {
      extras.query = { per_page: 20 };
    }
    if (!names.includes("body")) {
      extras.body = { name: "x" };
    }
    const cases: (readonly [string, unknown, boolean])[] = [
      ["extras", { ...full, ...extras }, true],
      ["unknown", { ...full, unrelated: 1 }, false],
      ["nested", { ...full, query: { per_page: { nested: 1 } } }, false],
      ["long", { ...full, query: { per_page: new Array(65).fill(1) } }, false],
      ["oversized", { ...full, query: { per_page: "a".repeat(9000) } }, false],
    ];
    for (const [label, input, want] of cases) {
      if (tool.inputSchema.safeParse(input).success !== want) {
        return `${tool.operationId}-${label}-${names.join("_")}`;
      }
    }
  }
  return "none";
}

describe("generated MCP schemas across the whole table", () => {
  const tools = createMcpTools(new OrchidClient());

  test("one tool per endpoint, bound to the same operationId and path", () => {
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    for (const [index, tool] of tools.entries()) {
      const endpoint = SDK_ENDPOINTS[index];
      if (!endpoint) {
        throw new Error(`missing endpoint at ${index}`);
      }
      expect(tool.operationId).toBe(endpoint.operationId);
      expect(tool.path).toBe(endpoint.path);
      expect(tool.method).toBe(endpoint.method);
    }
  });

  test("each schema requires exactly the path parameters of its template", () => {
    for (const tool of tools) {
      const names = pathParams(tool.path);
      const full: Record<string, string> = {};
      for (const name of names) {
        full[name] = "value";
      }
      expect(tool.inputSchema.safeParse(full).success).toBe(true);
      for (const name of names) {
        const partial: Record<string, string> = { ...full };
        delete partial[name];
        expect(tool.inputSchema.safeParse(partial).success).toBe(false);
      }
    }
  });

  test(`schema acceptance matches: ${schemaMismatch()}`, () => {
    expect(schemaMismatch()).toBe("none");
  });

  test("handlers reject prototype-polluted input before the schema runs", async () => {
    let calls = 0;
    const toolsWithCounter = createMcpTools(
      new OrchidClient({
        fetch: async () => {
          calls += 1;
          return new Response("{}", { status: 200 });
        },
      })
    );
    for (const tool of toolsWithCounter) {
      const result = await tool.handler(pollutedInput());
      expect(result.isError).toBe(true);
    }
    expect(calls).toBe(0);
  });

  test("handlers reject missing path parameters before calling the network", async () => {
    let calls = 0;
    const toolsWithCounter = createMcpTools(
      new OrchidClient({
        fetch: async () => {
          calls += 1;
          return new Response("{}", { status: 200 });
        },
      })
    );
    for (const tool of toolsWithCounter) {
      const result = await tool.handler({});
      if (pathParams(tool.path).length > 0) {
        expect(result.isError).toBe(true);
      }
    }
    expect(calls).toBe(toolsWithCounter.filter((tool) => pathParams(tool.path).length === 0).length);
  });

  test("the exported catalogue matches the tools built from a fresh client", () => {
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual(tools.map((tool) => tool.name));
  });
});
