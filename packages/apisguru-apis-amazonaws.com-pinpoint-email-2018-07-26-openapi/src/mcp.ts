/**
 * Semantic MCP server for the Amazon Pinpoint Email API.
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * generated from the endpoint row (path parameters, implied query parameters,
 * and optional query/body passthrough).
 */
import { z } from "zod";
import { ENDPOINTS, impliedQueryNames, pathParamNames } from "./endpoints";
import { PinpointEmailClient, type ClientConfig, type SDKResponse } from "./client";

export interface ToolContext {
  client: PinpointEmailClient;
}

export interface ToolResult {
  ok: true;
  operationId: string;
  method: string;
  path: string;
  status: number;
  data: unknown;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>, context?: ToolContext) => Promise<ToolResult>;
}

/** Human readable description derived from the operation id. */
export function describeOperation(operationId: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(" ");
  return `Amazon Pinpoint Email: ${words.join(" ")}`.trim();
}

/** Builds the strict Zod schema for one endpoint row. */
export function buildSchema(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {
    query: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])).optional(),
    body: z.unknown().optional(),
    headers: z.record(z.string(), z.string()).optional(),
    signal: z.unknown().optional(),
  };
  for (const name of pathParamNames(path)) {
    shape[name] = z.union([z.string(), z.number()]);
  }
  for (const name of impliedQueryNames(path)) {
    shape[name] = z.union([z.string(), z.number(), z.array(z.string())]);
  }
  return z.object(shape).strict() as z.ZodType<Record<string, unknown>>;
}

function splitInput(path: string, input: Record<string, unknown>) {
  const pathParams: Record<string, string | number> = {};
  for (const name of pathParamNames(path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
  }
  const query: Record<string, string | number | boolean | Array<string | number>> = {};
  const rawQuery = input.query;
  if (rawQuery && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      } else if (Array.isArray(value)) {
        query[key] = value.map((item) => String(item));
      }
    }
  }
  for (const name of impliedQueryNames(path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") query[name] = value;
    else if (Array.isArray(value)) query[name] = value.map((item) => String(item));
  }
  const headers = input.headers && typeof input.headers === "object" ? (input.headers as Record<string, string>) : undefined;
  return { pathParams, query, body: input.body, headers, signal: input.signal as AbortSignal | undefined };
}

export function createTool(
  method: string,
  path: string,
  operationId: string,
  client: PinpointEmailClient,
): McpTool {
  const inputSchema = buildSchema(path);
  return {
    name: operationId,
    description: describeOperation(operationId),
    method,
    path,
    inputSchema,
    handler: async (input: Record<string, unknown>, context?: ToolContext): Promise<ToolResult> => {
      const parsed = inputSchema.parse(input);
      const activeClient = context?.client ?? client;
      const parts = splitInput(path, parsed);
      const response: SDKResponse<unknown> = await activeClient.request(method, path, {
        pathParams: parts.pathParams,
        query: parts.query,
        body: parts.body,
        headers: parts.headers,
        signal: parts.signal,
      });
      return {
        ok: true,
        operationId,
        method,
        path,
        status: response.status,
        data: response.data,
      };
    },
  };
}

/** Creates the full MCP tool set for a client configuration. */
export function createTools(config: ClientConfig = {}): McpTool[] {
  const client = new PinpointEmailClient(config);
  return ENDPOINTS.map(([method, path, operationId]) => createTool(method, path, operationId, client));
}

export const MCP_TOOLS: McpTool[] = createTools();

/** Looks up a tool by operation id. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
