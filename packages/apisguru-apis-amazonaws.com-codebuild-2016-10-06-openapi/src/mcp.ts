/**
 * Semantic MCP server for AWS CodeBuild (2016-10-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool list is derived from {@link OPERATION_ROWS}, so a new operation is
 * one extra table row rather than a hand-written tool definition.
 *
 * Untrusted tool input is bounded before it reaches a Zod schema, so a
 * deeply nested or oversized payload is refused instead of being walked.
 */
import { z } from "zod";
import { codebuildToolSchema } from "@factory/core/codebuild-mcp";
import { assertBoundedValue } from "@factory/core";
import { CodeBuildClient, type JsonObject, OPERATION_ROWS, targetPath } from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodeBuildClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeBuildClient) => Promise<unknown>;
}

/** Nesting depth accepted by a tool input. */
export const MAX_TOOL_DEPTH = 16;
/** Nodes accepted by one tool input. */
export const MAX_TOOL_NODES = 5_000;
/** Length accepted for a single tool input string. */
export const MAX_TOOL_STRING = 100_000;

let sharedClient: CodeBuildClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeBuildClient {
  if (sharedClient === null) {
    sharedClient = new CodeBuildClient();
  }
  return sharedClient;
}

function defineTool(operationId: string, requiredKey: string): McpTool {
  const inputSchema = codebuildToolSchema(operationId, requiredKey);
  return {
    name: operationId,
    description: `Invokes the ${operationId} operation of the CodeBuild API.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema,
    handler: async (input: unknown, client?: CodeBuildClient): Promise<unknown> => {
      assertBoundedValue(input, {
        maxDepth: MAX_TOOL_DEPTH,
        maxNodes: MAX_TOOL_NODES,
        maxString: MAX_TOOL_STRING,
      });
      const parsed = inputSchema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      return target.call(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_ROWS.map((row) => defineTool(row[0], row[1]));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: JsonObject,
  client?: CodeBuildClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    return Promise.reject(new Error(`Unknown MCP tool: ${name}`));
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
