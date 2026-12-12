import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { ConsumptionClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools, type McpTool } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";

interface Recorded {
  readonly url: string;
  readonly method: string;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Minimal valid input for a tool: every required key of its generated schema. */
function sampleInput(tool: McpTool): Record<string, unknown> {
  const shape = (tool.inputSchema as z.ZodObject<z.ZodRawShape>).shape;
  const input: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(shape)) {
    if (field.isOptional()) {
      continue;
    }
    if (key === "grain") {
      input[key] = "monthly";
    } else if (key === "filter") {
      input[key] = "properties/usageDate ge '2017-10-01'";
    } else if (key === "body") {
      input[key] = tool.name.startsWith("cost_tags") ? {} : { properties: { amount: 1, category: "Cost" } };
    } else if (key === "top") {
      input[key] = 5;
    } else {
      input[key] = "value-1";
    }
  }
  return input;
}

describe("MCP tool table", () => {
  test("every tool has a unique name and a strict schema", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ ...sampleInput(tool), unexpected: true }).success).toBe(false);
    }
  });

  test("every generated schema validates its required input and its handler calls the matching route", async () => {
    const mock = mockFetch();
    const tools = createMcpTools(new ConsumptionClient({ fetch: mock.fetch }));
    expect(tools).toHaveLength(MCP_TOOLS.length);
    for (const tool of tools) {
      const result = await tool.handler(sampleInput(tool));
      expect(result.isError).toBeUndefined();
      const call = mock.calls[mock.calls.length - 1];
      expect(call?.method).toBe(tool.method);
      expect(new URL(call?.url ?? "").pathname).toBe(tool.path.replace(/\{[^}]+\}/g, "value-1"));
    }
    expect(mock.calls).toHaveLength(tools.length);
  });

  test("a missing path parameter is reported without any request", async () => {
    const mock = mockFetch();
    const tools = createMcpTools(new ConsumptionClient({ fetch: mock.fetch }));
    const scoped = tools.filter((tool) => /\{[^}]+\}/.test(tool.path));
    expect(scoped.length).toBeGreaterThan(0);
    for (const tool of scoped) {
      const result = await tool.handler({});
      expect(result.isError).toBe(true);
    }
    expect(mock.calls).toHaveLength(0);
  });

  test("list query options reach the wire on a subscription scoped tool", async () => {
    const mock = mockFetch();
    const tools = createMcpTools(new ConsumptionClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "usage_details_list");
    if (!tool) {
      throw new Error("usage_details_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, filter: "tags eq 'dev'", top: 2 });
    expect(result.isError).toBeUndefined();
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev'");
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2018-06-30");
  });
});
