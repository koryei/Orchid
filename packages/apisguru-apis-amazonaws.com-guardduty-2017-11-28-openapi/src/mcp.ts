/**
 * Semantic MCP server for Amazon GuardDuty (2017-11-28).
 *
 * Every tool mirrors one (METHOD, path) operation of the OpenAPI document.
 * The strict Zod input schema of a tool is generated from the path template of
 * its row, so path parameters are real, required fields, and the handler
 * forwards validated arguments to the SDK client.
 */
import { z } from "zod";
import { ENDPOINT_TABLE } from "./endpoints/table";
import { GuardDutyClient, pathParams, type GuardDutyClientConfig, type JsonObject } from "./client";

/** Validated arguments handed to a tool handler. */
export interface ToolArguments {
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
}

/** One MCP tool: a named operation with a schema and an executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolArguments, z.ZodTypeDef, unknown>;
  readonly handler: (args: ToolArguments) => Promise<unknown>;
}

/** Builds the strict input schema of a tool from its path template. */
export function schemaForPath(path: string): z.ZodType<ToolArguments, z.ZodTypeDef, unknown> {
  const names = pathParams(path);
  const paramsShape: Record<string, z.ZodString> = {};
  for (const name of names) {
    paramsShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z
    .object({ query: z.record(z.string()).optional(), body: z.unknown().optional() })
    .extend(paramsShape)
    .transform((value): ToolArguments => {
      const record = value as Record<string, unknown>;
      const params: Record<string, string> = {};
      for (const name of names) {
        const raw = record[name];
        if (typeof raw === "string") {
          params[name] = raw;
        }
      }
      const query: Record<string, string> = {};
      for (const [key, item] of Object.entries(value.query ?? {})) {
        query[key] = item;
      }
      return { params, query, body: value.body };
    });
}

/** Creates the MCP tools for a client. */
export function createTools(client: GuardDutyClient): McpTool[] {
  return ENDPOINT_TABLE.map(([method, path, operationId]) => ({
    name: operationId,
    description: `${method} ${path} — Amazon GuardDuty ${operationId}.`,
    method,
    path,
    operationId,
    inputSchema: schemaForPath(path),
    handler: (args: ToolArguments) =>
      client.request<JsonObject>(method, path, args.params, {
        query: args.query,
        body: args.body,
      }),
  }));
}

/** Looks up a tool by name. */
export function findTool(tools: ReadonlyArray<McpTool>, name: string): McpTool | undefined {
  return tools.find((tool) => tool.name === name);
}

/** Creates a default MCP server bundle (client plus tools). */
export function createMcpServer(config: GuardDutyClientConfig = {}): {
  client: GuardDutyClient;
  tools: McpTool[];
} {
  const client = new GuardDutyClient(config);
  return { client, tools: createTools(client) };
}

const defaultServer = createMcpServer();

/** Every MCP tool exposed by this package, backed by the default client. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = defaultServer.tools;

/** The client backing {@link MCP_TOOLS}. */
export const MCP_CLIENT: GuardDutyClient = defaultServer.client;
