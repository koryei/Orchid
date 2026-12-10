/**
 * Semantic MCP (Model Context Protocol) server surface for the
 * vRealize Network Insight API (1.0.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link VrniClient}.
 */
import { z } from "zod";
import { VrniClient } from "./client";
import { OPERATIONS, type OperationSpec, type ParamSpec } from "./operations";

/** A single MCP tool exposing one API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VrniClient) => Promise<unknown>;
}

/** Shape of a validated tool input. */
interface ToolInput {
  pathParams: Record<string, string | number>;
  query: Record<string, string | number | undefined>;
  body?: unknown;
}

function paramSchema(param: ParamSpec): z.ZodTypeAny {
  const base =
    param.type === "string"
      ? z.string().min(1).max(512)
      : param.type === "integer"
        ? z.number().int().nonnegative()
        : z.number().nonnegative();
  const described = base.describe(param.description);
  return param.required ? described : described.optional();
}

function toSnakeCase(value: string): string {
  const cleaned = value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const lowered = cleaned.toLowerCase();
  return /^[0-9]/.test(lowered) ? `op_${lowered}` : lowered;
}

function toolName(op: OperationSpec): string {
  const prefix = op.tag === "Authentication" ? "auth" : toSnakeCase(op.tag);
  return `${prefix}_${toSnakeCase(op.operationId)}`;
}

function buildInputSchema(op: OperationSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of op.params) {
    shape[param.name] = paramSchema(param);
  }
  if (op.hasBody) {
    shape.body = z
      .record(z.string(), z.unknown())
      .describe(`JSON request body for ${op.method} ${op.path}`);
  }
  return z.object(shape).strict();
}

function buildTool(op: OperationSpec): McpTool {
  return {
    name: toolName(op),
    description: `${op.summary} (${op.method} ${op.path})`,
    method: op.method,
    path: op.path,
    inputSchema: buildInputSchema(op),
    handler: async (args: unknown, client: VrniClient): Promise<unknown> => {
      const parsed = buildInputSchema(op).parse(args) as Record<string, unknown>;
      const input: ToolInput = { pathParams: {}, query: {} };
      for (const param of op.params) {
        const value = parsed[param.name];
        if (value === undefined) {
          continue;
        }
        const scalar = value as string | number;
        if (param.kind === "path") {
          input.pathParams[param.name] = scalar;
        } else if (param.kind === "query") {
          input.query[param.name] = scalar;
        }
      }
      if (op.hasBody) {
        input.body = parsed.body;
      }
      return client.call<unknown>(op, input);
    },
  };
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = OPERATIONS.map(buildTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VrniClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

/** JSON-schema-free tool listing suitable for an MCP `tools/list` response. */
export function listMcpTools(): { name: string; description: string; method: string; path: string }[] {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
  }));
}
