import { z } from "zod";
import { OrchidClient, createClient, pathParamNames } from "./client";
import { endpointTable } from "./endpoints";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<unknown>;
}

function schemaFor(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.union([z.string(), z.number()]).describe(`path parameter ${name}`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional()
    .describe("query string parameters");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
}

function handlerFor(client: OrchidClient, method: string, path: string) {
  return async (input: Record<string, unknown>): Promise<unknown> => {
    const pathParams: Record<string, string | number> = {};
    for (const name of pathParamNames(path)) {
      const value = input[name];
      if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
    }
    const rawQuery = input["query"];
    const query: Record<string, string | number | boolean | null | undefined> = {};
    if (rawQuery && typeof rawQuery === "object") {
      for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
        if (value === null || ["string", "number", "boolean"].includes(typeof value)) {
          query[key] = value as string | number | boolean | null;
        }
      }
    }
    const response = await client.request(method, path, {
      pathParams,
      query,
      body: input["body"],
    });
    return response.data;
  };
}

export function buildMcpTools(client: OrchidClient = createClient()): McpTool[] {
  return endpointTable.map(([method, path, operationId]) => ({
    name: operationId,
    description: `${method} ${path}`,
    method,
    path,
    inputSchema: schemaFor(path),
    handler: handlerFor(client, method, path),
  }));
}

export const MCP_TOOLS: McpTool[] = buildMcpTools();
