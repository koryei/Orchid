import { z } from "zod";
import { LocationClient, SDK_ENDPOINTS, type RequestOptions } from "./client.js";
import { pathParamNames } from "./endpoints/types.js";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: unknown) => Promise<unknown>;
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export function createMcpTools(client: LocationClient): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const paramNames = pathParamNames(endpoint.path);
    const shape: z.ZodRawShape = {};
    if (paramNames.length > 0) {
      const pathShape: z.ZodRawShape = {};
      for (const name of paramNames) {
        pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
      }
      shape.pathParams = z.object(pathShape);
    }
    shape.query = z.record(queryValueSchema).optional();
    shape.body = z.unknown().optional();
    const inputSchema = z.object(shape);
    return {
      name: endpoint.operationId,
      description: `${endpoint.method} ${endpoint.path} (Amazon Location Service)`,
      method: endpoint.method,
      path: endpoint.path,
      inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = inputSchema.parse(input) as RequestOptions;
        return client.request(endpoint.method, endpoint.path, parsed);
      },
    };
  });
}

export const MCP_TOOLS: McpTool[] = createMcpTools(new LocationClient());
