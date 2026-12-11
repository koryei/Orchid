/**
 * Semantic MCP server for the Campaign Manager 360 API (v3.3).
 *
 * Every OpenAPI operation becomes one MCP tool. The tool set is generated from
 * the endpoint table: each row yields a strict Zod input schema built from the
 * row's path parameters (plus optional `query` and `body` fields) and an
 * executable handler wired to {@link DfareportingClient}.
 */
import { z } from "zod";
import {
  DfareportingClient,
  pathParams,
  type ClientConfig,
  type HttpMethod,
  type QueryParams,
} from "./client.js";
import { ALL_ROWS } from "./endpoints/index.js";

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DfareportingClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

/** `dfareporting.accounts.list` becomes `dfareporting_accounts_list`. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

const querySchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query string parameters; repeated keys may be passed as arrays of scalars.");
const bodySchema = z.unknown().optional().describe("JSON request body, when the operation accepts one.");

function buildInputSchema(pathTemplate: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(pathTemplate)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\`.`);
  }
  shape["query"] = querySchema;
  shape["body"] = bodySchema;
  return z.object(shape).strict();
}

function buildTool(method: HttpMethod, path: string, operationId: string): McpTool {
  const inputSchema = buildInputSchema(path);
  return {
    name: toolName(operationId),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input, context) => {
      const parsed = asRecord(inputSchema.parse(input));
      const params: Record<string, string> = {};
      for (const name of pathParams(path)) {
        const raw = parsed[name];
        params[name] = typeof raw === "string" ? raw : String(raw);
      }
      const query = parsed["query"];
      return context.client.request(method, path, params, {
        query: typeof query === "object" && query !== null ? (query as unknown as QueryParams) : undefined,
        body: parsed["body"],
      });
    },
  };
}

/** Every OpenAPI operation of the spec, exposed as an executable MCP tool. */
export const MCP_TOOLS: readonly McpTool[] = ALL_ROWS.map(([method, path, operationId]) =>
  buildTool(method, path, operationId)
);

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new DfareportingClient(config) };
}

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
