import { expect } from "bun:test";
import type { McpToolResult } from "../src/mcp";

/** Text of the first content block of an MCP tool result. */
export function firstText(result: McpToolResult): string {
  return result.content[0]?.text ?? "";
}

/** Assert that a tool call succeeded and return its parsed JSON payload. */
export function payload<T>(result: McpToolResult): T {
  expect(result.isError).toBeUndefined();
  return JSON.parse(firstText(result)) as T;
}

/** Assert that a tool call failed and return its error text. */
export function errorText(result: McpToolResult): string {
  expect(result.isError).toBe(true);
  return firstText(result);
}
