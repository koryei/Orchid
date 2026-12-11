import { z } from "zod";
import { ENDPOINTS, type Endpoint } from "./endpoints";
import { createClient, pathParameterNames, type OrchidClient, type RequestOptions } from "./client";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<RequestOptions>;
  handler: (input: RequestOptions) => Promise<unknown>;
}

const METHOD_DESCRIPTIONS: Record<string, string> = {
  GET: "Reads",
  POST: "Runs the action",
  PUT: "Creates or updates",
  PATCH: "Updates",
  DELETE: "Deletes",
};

function schemaFor(endpoint: Endpoint): z.ZodType<RequestOptions> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameterNames(endpoint.path)) {
    shape[name] = z.union([z.string().min(1), z.number()]).describe(`Path parameter ${name}`);
  }
  const schema = z.object({
    pathParams: z.object(shape).strict(),
    query: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
    body: z.unknown().optional(),
    headers: z.record(z.string()).optional(),
  });
  return schema as unknown as z.ZodType<RequestOptions>;
}

function createTool(endpoint: Endpoint, client: OrchidClient): McpTool {
  const verb = METHOD_DESCRIPTIONS[endpoint.method] ?? "Calls";
  const inputSchema = schemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: `${verb} ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: RequestOptions) => {
      const parsed = inputSchema.parse(input);
      const response = await client.request(endpoint.method, endpoint.path, parsed);
      return response.data;
    },
  };
}

export function buildMcpTools(client: OrchidClient = createClient()): McpTool[] {
  return ENDPOINTS.map((endpoint) => createTool(endpoint, client));
}

export const MCP_TOOLS: McpTool[] = buildMcpTools();

export function findMcpTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
