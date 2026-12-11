import { z } from "zod";
import {
  ContractFitClient,
  type ClientOptions,
  type RequestOptions,
} from "./client.js";
import { ENDPOINTS } from "./endpoints/index.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<RequestOptions>;
  readonly handler: (input: RequestOptions) => Promise<unknown>;
}

/** Path parameter names extracted from a `/a/{b}/c` style template. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
}

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/** Build the strict Zod input schema for one endpoint from its path template. */
export function buildInputSchema(path: string): z.ZodType<RequestOptions> {
  const paramsShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    paramsShape[name] = z.union([z.string(), z.number()]);
  }
  return z
    .object({
      params: z.object(paramsShape).strict().optional(),
      query: z.record(z.string(), queryValue).optional(),
      headers: z.record(z.string(), z.string()).optional(),
      body: z.unknown().optional(),
    })
    .strict() as unknown as z.ZodType<RequestOptions>;
}

function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

/** Create a semantic MCP tool wrapping one OpenAPI operation. */
export function createEndpointTool(
  method: string,
  path: string,
  operationId: string,
  options: ClientOptions = {}
): McpTool {
  const schema = buildInputSchema(path);
  const params = pathParams(path);
  const target = params.length > 0 ? ` Required path parameters: ${params.join(", ")}.` : "";
  return {
    name: toolName(operationId),
    description: `${method} ${path} - Contract.fit operation ${operationId}.${target}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: RequestOptions): Promise<unknown> => {
      const parsed = schema.parse(input ?? {}) as RequestOptions;
      const client = new ContractFitClient(options);
      return client.request(method, path, parsed);
    },
  };
}

/** Every MCP tool, generated from the endpoint table. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map((row) =>
  createEndpointTool(row[0], row[1], row[2])
);

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
