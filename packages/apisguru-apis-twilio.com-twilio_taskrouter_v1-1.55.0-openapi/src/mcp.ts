import { z } from "zod";
import { ENDPOINTS } from "./endpoints/index.js";
import { TaskRouterClient } from "./client.js";
import { pathParamNames, type HttpResult } from "./types.js";

/** Shape of a single MCP tool exposed by the semantic server. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (args: unknown) => Promise<HttpResult<unknown>>;
}

/** Callable surface the MCP handlers depend on. */
type Caller = Pick<TaskRouterClient, "call">;

/** Human-readable summary of an operation id, e.g. `ListTask` -> `List Task`. */
function describeOperation(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

/** Build a strict Zod schema from an operation's path and query parameters. */
function schemaFor(path: string, query: readonly string[]): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const name of query) {
    shape[name] = z
      .union([z.string(), z.number(), z.boolean()])
      .optional()
      .describe(`Query parameter ${name}`);
  }
  return z.object(shape).strict();
}

/** Split parsed arguments into path params, query params and a form body. */
function splitArgs(
  path: string,
  query: readonly string[],
  args: Record<string, unknown>
): {
  params: Record<string, string>;
  queryValues: Record<string, string | number | boolean | undefined>;
  body: Record<string, string | number | boolean | undefined>;
} {
  const pathNames = new Set(pathParamNames(path));
  const queryNames = new Set(query);
  const params: Record<string, string> = {};
  const queryValues: Record<string, string | number | boolean | undefined> = {};
  const body: Record<string, string | number | boolean | undefined> = {};
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined) continue;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    if (pathNames.has(key)) {
      params[key] = String(value);
    } else if (queryNames.has(key)) {
      queryValues[key] = value;
    } else {
      body[key] = value;
    }
  }
  return { params, queryValues, body };
}

/**
 * Build the semantic MCP tool list for a client.
 *
 * Each entry mirrors one OpenAPI operation, validates its arguments with a
 * generated Zod schema and executes the matching SDK call.
 */
export function buildMcpTools(client: Caller): McpTool[] {
  return ENDPOINTS.map(([method, path, operationId, query]) => {
    const queryNames = query ?? [];
    const inputSchema = schemaFor(path, queryNames);
    return {
      name: operationId,
      description: `${describeOperation(operationId)} (${method} ${path})`,
      method,
      path,
      inputSchema,
      handler: async (args: unknown): Promise<HttpResult<unknown>> => {
        const parsed = inputSchema.parse(args ?? {}) as Record<string, unknown>;
        const { params, queryValues, body } = splitArgs(path, queryNames, parsed);
        const options: Parameters<Caller["call"]>[2] = { query: queryValues };
        if (method !== "GET" && method !== "DELETE" && Object.keys(body).length > 0) {
          options.body = body;
        }
        return client.call(operationId, params, options);
      },
    };
  });
}

let sharedClient: Caller | null = null;

/** Bind the MCP server to a configured client instance. */
export function configureMcp(client: Caller): void {
  sharedClient = client;
}

const unconfigured: Caller = {
  call: async () => {
    throw new Error("MCP server is not configured: call configureMcp(client) first");
  },
};

/** Every MCP tool, one per OpenAPI operation, dispatching to the shared client. */
export const MCP_TOOLS: McpTool[] = buildMcpTools({
  call: (operationId, params, options) => (sharedClient ?? unconfigured).call(operationId, params, options),
});

/** Look up one tool by operation id. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
