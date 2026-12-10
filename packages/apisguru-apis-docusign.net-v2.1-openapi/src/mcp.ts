/**
 * Semantic MCP (Model Context Protocol) server surface for the DocuSign
 * eSignature REST API v2.1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` (path parameters are derived from the path template and
 * required, query values are scalar maps, the body is passed through) and an
 * executable `handler` wired to {@link DocuSignClient}.
 */
import { z } from "zod";
import { DocuSignClient } from "./client";
import { ENDPOINTS } from "./endpoints";

/** Validated arguments accepted by every generated tool. */
export interface ToolInput {
  pathParams: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
}

/** A single MCP tool exposing one DocuSign REST operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DocuSignClient) => Promise<unknown>;
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Builds a strict object schema requiring exactly the path parameters of a template. */
function pathParamsSchema(pathTemplate: string): z.ZodObject<Record<string, z.ZodString>, "strict"> {
  const shape: Record<string, z.ZodString> = {};
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (!name) {
      continue;
    }
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z.object(shape).strict();
}

/** Turns an OpenAPI operationId into a stable snake_case tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Builds one fully wired tool from a `(METHOD, path, operationId)` tuple. */
function defineTool(method: string, pathTemplate: string, operationId: string, name: string): McpTool {
  const inputSchema = z
    .object({
      pathParams: pathParamsSchema(pathTemplate),
      query: z.record(z.string(), queryValueSchema).optional(),
      body: z.unknown().optional(),
    })
    .strict();

  const handler = async (args: unknown, client: DocuSignClient): Promise<unknown> => {
    const input = inputSchema.parse(args) as ToolInput;
    return client.request(method, pathTemplate, {
      pathParams: input.pathParams,
      query: input.query,
      body: input.body,
    });
  };

  return {
    name,
    description: `${operationId}: ${method} ${pathTemplate}`,
    method,
    path: pathTemplate,
    operationId,
    inputSchema,
    handler,
  };
}

function buildTools(): McpTool[] {
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const [method, pathTemplate, operationId] of ENDPOINTS) {
    const base = toolName(operationId);
    let name = base;
    let suffix = 2;
    while (used.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    tools.push(defineTool(method, pathTemplate, operationId, name));
  }
  return tools;
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = buildTools();

/** Convenience lookup of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DocuSignClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
