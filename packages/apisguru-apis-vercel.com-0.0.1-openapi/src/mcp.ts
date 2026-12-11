/**
 * Semantic MCP (Model Context Protocol) server surface for the Vercel API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link VercelClient}.
 * Schemas are generated from each endpoint row, so path parameters are
 * required strings and query parameters are optional strings.
 */
import { z } from "zod";
import { ENDPOINTS, VercelClient, pathParamsOf, queryParamsOf, type EndpointTuple } from "./client";

/** Definition of one generated MCP tool. */
export interface McpToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VercelClient) => Promise<unknown>;
}

function toolName(operationId: string, method: string, pathTemplate: string): string {
  const cleaned = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const fallback = `${method}_${pathTemplate}`.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return (cleaned.length > 0 ? cleaned : fallback).toLowerCase();
}

function schemaFor(row: EndpointTuple): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(row[1])) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\``);
  }
  for (const name of queryParamsOf(row)) {
    shape[name] = z.string().optional().describe(`Query parameter \`${name}\``);
  }
  if (row[4] === 1) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function buildTool(row: EndpointTuple): McpToolDefinition {
  const [method, pathTemplate, operationId] = row;
  const inputSchema = schemaFor(row);
  return {
    name: toolName(operationId, method, pathTemplate),
    description: `${method} ${pathTemplate} - ${operationId}`,
    method,
    path: pathTemplate,
    operationId,
    inputSchema,
    handler: async (args: unknown, client: VercelClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      const path: Record<string, string> = {};
      const query: Record<string, string> = {};
      for (const name of pathParamsOf(pathTemplate)) {
        path[name] = String(parsed[name]);
      }
      for (const name of queryParamsOf(row)) {
        const value = parsed[name];
        if (value !== undefined) {
          query[name] = String(value);
        }
      }
      return client.request<unknown>(method, pathTemplate, { pathParams: path, query, body: parsed.body });
    },
  };
}

/** Every tool exposed by the MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpToolDefinition[] = ENDPOINTS.map((row) => buildTool(row));

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpToolDefinition> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VercelClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
