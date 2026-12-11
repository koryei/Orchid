/**
 * Semantic MCP server for the Azure API Management management API.
 *
 * Every OpenAPI operation becomes one MCP tool. The strict Zod input schema of
 * a tool is generated from its path template, so the schemas are real without
 * being typed out by hand.
 */
import { z } from "zod";
import { ENDPOINT_ROWS, API_PREFIX, pathParams } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/index";
import { OrchidClient } from "./client";
import type { CallParams, ClientOptions, QueryValue } from "./client";

/** One MCP tool: identity, strict schema, description and executable handler. */
export interface McpTool {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly inputSchema: z.ZodType;
  readonly handler: (input: unknown) => Promise<unknown>;
}

/** Optional query/body/header payload accepted by every generated tool. */
const extraShape = {
  query: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
  body: z.unknown().optional(),
  headers: z.record(z.string()).optional(),
};

/** Build the strict input schema of a row from its path placeholders. */
function schemaFor(row: EndpointRow): z.ZodType {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row)) {
    shape[name] = z.string().min(1);
  }
  return z.object({ ...shape, ...extraShape }).strict();
}

/** Split validated input into path values and the rest of the call payload. */
function toCallParams(input: Record<string, unknown>, names: readonly string[]): CallParams {
  const path: Record<string, string> = {};
  for (const name of names) {
    const value = input[name];
    if (typeof value === "string") {
      path[name] = value;
    }
  }
  const query = input.query as Record<string, QueryValue> | undefined;
  const headers = input.headers as Record<string, string> | undefined;
  return { path, query, headers, body: input.body };
}

/** Create the MCP tools for a client instance (all operations of the table). */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client = new OrchidClient(options);
  return ENDPOINT_ROWS.map((row) => {
    const [method, suffix, operationId] = row;
    const names = pathParams(row);
    const inputSchema = schemaFor(row);
    return {
      name: operationId,
      method,
      path: `${API_PREFIX}${suffix}`,
      description: `${method} ${API_PREFIX}${suffix}`,
      inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = inputSchema.parse(input);
        const params = toCallParams(parsed as Record<string, unknown>, names);
        return client.call(operationId, params);
      },
    };
  });
}

/** MCP tools bound to the default client configuration. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

/** Look a tool up by name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
