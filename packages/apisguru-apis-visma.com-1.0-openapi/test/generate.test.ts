import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { MCP_TOOLS, createMcpTools, pathParamNames, toolName } from "../src/mcp";
import { OrchidClient } from "../src/client";

describe("MCP schema construction", () => {
  test("every tool exposes a strict Zod schema and executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema).toBeInstanceOf(z.ZodType);
      expect(tool.inputSchema.safeParse({ unknownKey: 1 }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("path templates produce required path parameter schemas", () => {
    const parameterized = MCP_TOOLS.find((tool) => pathParamNames(tool.path).length > 0);
    if (!parameterized) {
      throw new Error("expected at least one parameterized endpoint");
    }
    const names = pathParamNames(parameterized.path);
    const missing = parameterized.inputSchema.safeParse({});
    expect(missing.success).toBe(false);
    const pathParams: Record<string, string> = {};
    for (const name of names) {
      pathParams[name] = "abc";
    }
    expect(parameterized.inputSchema.safeParse({ pathParams }).success).toBe(true);
  });

  test("tool names are deterministic snake_case", () => {
    expect(toolName("HeartBeat_GetServerStatus")).toBe("heart_beat_get_server_status");
    expect(toolName("Activities_PostActivity")).toBe("activities_post_activity");
  });

  test("tools are rebuilt per client instance", () => {
    const tools = createMcpTools(new OrchidClient());
    expect(tools).toHaveLength(MCP_TOOLS.length);
    expect(tools[0]?.name).toBe(MCP_TOOLS[0]?.name);
  });
});
