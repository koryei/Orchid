/**
 * Semantic MCP server for the AWS Well-Architected Tool API (2020-03-31).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. Rows come from the shared table in `./endpoints`, so a tool's schema
 * is derived from its path template and query list instead of being typed out
 * by hand.
 */
import { z } from "zod";
import { WellArchitectedClient } from "./client";
import { ROWS } from "./endpoints";
import { methodName, pathNames, queryNames } from "./endpoints/row";
import { rowSchema } from "./schemas";
import { assertBoundedValue, MAX_INPUT_DEPTH, MAX_INPUT_NODES } from "./security";

/** Limits enforced on every MCP tool input. */
export const MCP_INPUT_LIMITS = {
  maxDepth: MAX_INPUT_DEPTH,
  maxNodes: MAX_INPUT_NODES,
} as const;

export { MAX_INPUT_DEPTH, MAX_INPUT_NODES };

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: WellArchitectedClient) => Promise<unknown>;
}

let sharedClient: WellArchitectedClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WellArchitectedClient {
  if (sharedClient === null) {
    sharedClient = new WellArchitectedClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROWS.map((row) => {
  const inputSchema = rowSchema(pathNames(row.p), queryNames(row));
  return {
    name: row.n,
    description: `Invokes ${row.n}: ${row.m} ${row.p}.`,
    method: row.m,
    path: row.p,
    inputSchema,
    handler: (input: unknown, client?: WellArchitectedClient): Promise<unknown> => {
      assertBoundedValue(input, MCP_INPUT_LIMITS);
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      return (client ?? getSharedClient()).invoke(row.n, parsed);
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: WellArchitectedClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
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

/** Generated method name backing a tool. */
export function toolMethod(tool: McpTool): string {
  return methodName(tool.name);
}

/** Workload identifier, re-exported for tool consumers. */
export type WellArchitectedWorkloadId = string;
/** Lens alias, re-exported for tool consumers. */
export type WellArchitectedLensAlias = string;
/** Profile ARN, re-exported for tool consumers. */
export type WellArchitectedProfileArn = string;
/** Question identifier, re-exported for tool consumers. */
export type WellArchitectedQuestionId = string;
/** Risk rating, re-exported for tool consumers. */
export type WellArchitectedRisk = "UNANSWERED" | "HIGH" | "MEDIUM" | "NONE" | "NOT_APPLICABLE";
