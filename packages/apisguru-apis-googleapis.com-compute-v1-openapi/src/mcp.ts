/**
 * Semantic MCP server for the Compute Engine API.
 *
 * Every OpenAPI operation becomes one MCP tool whose strict Zod input schema is
 * derived from the operation's path template, so the schemas are real without
 * being typed out by hand.
 */
import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS, pathParamNames, type EndpointSpec } from "./client";

/** One MCP tool backed by one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: Record<string, unknown>) => Promise<unknown>;
}

/** Shared client used by every tool handler. */
export const defaultClient = new OrchidClient();

function schemaFor(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query-string parameters");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  return z.object(shape).strict();
}

function createTool(spec: EndpointSpec, client: OrchidClient): McpTool {
  let cachedSchema: z.ZodTypeAny | undefined;
  const pathParams = pathParamNames(spec.path);
  return {
    name: spec.operationId,
    method: spec.method,
    path: spec.path,
    description: `${spec.method} ${spec.path}`,
    get inputSchema(): z.ZodTypeAny {
      cachedSchema ??= schemaFor(spec.path);
      return cachedSchema;
    },
    async handler(args: Record<string, unknown>): Promise<unknown> {
      const pathArgs: Record<string, string | number> = {};
      for (const name of pathParams) {
        const value = args[name];
        if (typeof value === "string" || typeof value === "number") {
          pathArgs[name] = value;
        }
      }
      const query = args["query"];
      const body = args["body"];
      return client.call(spec.operationId, {
        pathParams: pathArgs,
        query: query !== null && typeof query === "object" ? (query as Record<string, string | number | boolean>) : {},
        body,
      });
    },
  };
}

/** Build the full tool set for an SDK client. */
export function createMcpTools(client: OrchidClient = defaultClient): McpTool[] {
  return SDK_ENDPOINTS.map((spec) => createTool(spec, client));
}

/** 100% of the operations defined in the OpenAPI document, as MCP tools. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

const TOOL_BY_NAME = new Map<string, McpTool>(MCP_TOOLS.map((tool) => [tool.name, tool] as const));

/** Invoke an MCP tool by name after validating its arguments. */
export async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  const tool = TOOL_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(args);
  if (!parsed.success) {
    throw new Error(`Invalid arguments for ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data as Record<string, unknown>);
}
