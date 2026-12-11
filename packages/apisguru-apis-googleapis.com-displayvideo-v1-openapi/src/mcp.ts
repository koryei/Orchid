import { z } from "zod";

import { ENDPOINTS } from "./endpoints";
import type { Row } from "./endpoints/row";
import { pathParams } from "./endpoints/row";
import { createClient } from "./client";
import type { ApiResult, OrchidClient, OrchidConfig, RequestOptions } from "./client";

export type McpInputSchema = z.ZodObject<z.ZodRawShape>;

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: McpInputSchema;
  handler: (input: Record<string, unknown>) => Promise<ApiResult<unknown>>;
}

/** Build a strict Zod schema from a row's path parameters plus common extras. */
export const schemaFor = (row: Row): McpInputSchema => {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(row[1])) {
    shape[name] = z.union([z.string(), z.number()]).describe(`path parameter ${name}`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("query string parameters");
  shape.body = z.unknown().optional().describe("JSON request body");
  return z.object(shape).strict();
};

const toOptions = (row: Row, input: Record<string, unknown>): RequestOptions => {
  const parsed = schemaFor(row).parse(input);
  const record = parsed as Record<string, unknown>;
  const pathParamsOut: Record<string, string | number> = {};
  for (const name of pathParams(row[1])) {
    const value = record[name];
    if (typeof value === "string" || typeof value === "number") pathParamsOut[name] = value;
  }
  const query = record.query as Record<string, string | number | boolean> | undefined;
  return { pathParams: pathParamsOut, query, body: record.body };
};

export const toolFor = (row: Row, client: OrchidClient): McpTool => {
  const [method, path, operationId] = row;
  return {
    name: operationId.split(".").join("_"),
    description: `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schemaFor(row),
    async handler(input) {
      return client.request<unknown>(method, path, toOptions(row, input));
    },
  };
};

export const createMcpServer = (
  config: OrchidConfig = {}
): { tools: McpTool[]; client: OrchidClient } => {
  const client = createClient(config);
  return { tools: ENDPOINTS.map((row) => toolFor(row, client)), client };
};

export const MCP_TOOLS: McpTool[] = createMcpServer().tools;
