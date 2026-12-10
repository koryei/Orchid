import { z } from "zod";
import { NetboxClient, SDK_ENDPOINTS, createClient, type EndpointSpec, type RequestOptions } from "./client";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: Record<string, unknown>) => Promise<unknown>;
}

const QUERY_VALUE = z.union([z.string(), z.number(), z.boolean()]);

function pathParamSchema(pathTemplate: string): z.ZodObject<Record<string, z.ZodType<string | number>>> {
  const names = [...pathTemplate.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
  const shape: Record<string, z.ZodType<string | number>> = {};
  for (const name of names) {
    shape[name] = z.union([z.string(), z.number()]);
  }
  return z.object(shape).strict();
}

function inputSchemaFor(pathTemplate: string): z.ZodType<Record<string, unknown>> {
  const schema = z
    .object({
      pathParams: pathParamSchema(pathTemplate).optional(),
      query: z.record(z.string(), QUERY_VALUE).optional(),
      body: z.unknown().optional(),
      headers: z.record(z.string(), z.string()).optional(),
    })
    .strict();
  return schema as z.ZodType<Record<string, unknown>>;
}

function buildTool(client: NetboxClient, entry: EndpointSpec): McpTool {
  const inputSchema = inputSchemaFor(entry.path);
  return {
    name: entry.operationId,
    description: `${entry.method} ${entry.path}`,
    method: entry.method,
    path: entry.path,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.parse(input);
      const options: RequestOptions = {
        pathParams: parsed.pathParams as Record<string, string | number> | undefined,
        query: parsed.query as Record<string, unknown> | undefined,
        body: parsed.body,
        headers: parsed.headers as Record<string, string> | undefined,
      };
      return client.invoke(entry.operationId, options);
    },
  };
}

export function createMcpTools(client: NetboxClient = createClient()): McpTool[] {
  return SDK_ENDPOINTS.map((entry) => buildTool(client, entry));
}

export const MCP_TOOLS: McpTool[] = createMcpTools();
