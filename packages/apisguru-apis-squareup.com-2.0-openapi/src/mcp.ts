/**
 * Semantic MCP server for the Square Connect API (2.0).
 *
 * Each OpenAPI operation becomes one MCP tool whose strict Zod `inputSchema`
 * is generated from the row's path template parameters, so 100% endpoint
 * coverage is guaranteed by construction while staying table-driven.
 */
import { z } from "zod";
import { SquareClient } from "./client";
import { ENDPOINT_TABLE, rowPathParams } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/types";

/** A single callable MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

/** Parsed tool arguments. */
interface ToolInput {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  headers?: Record<string, string>;
}

function buildSchema(pathParamNames: readonly string[]): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames) {
    pathShape[name] = z.string().min(1);
  }
  return z
    .object({
      path: z.object(pathShape),
      query: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      body: z.unknown().optional(),
      headers: z.record(z.string(), z.string()).optional(),
    })
    .strict();
}

function buildTool(client: SquareClient, row: EndpointRow, name: string): McpTool {
  const [method, path, operationId] = row;
  const schema = buildSchema(rowPathParams(row));
  return {
    name,
    description: `${method} ${path} - Square Connect operation ${operationId}.`,
    operationId,
    method,
    path,
    inputSchema: schema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = schema.parse(input) as ToolInput;
      return client.call(method, path, {
        pathParams: parsed.path,
        query: parsed.query,
        body: parsed.body,
        headers: parsed.headers,
      });
    },
  };
}

function uniqueToolNames(rows: readonly EndpointRow[]): string[] {
  const seen = new Map<string, number>();
  const names: string[] = [];
  for (const row of rows) {
    const base = row[2];
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    names.push(count === 0 ? base : `${base}_${count + 1}`);
  }
  return names;
}

/**
 * Builds the MCP tool list for a client. Tool names are the OpenAPI
 * `operationId` values, suffixed only where the document repeats one.
 */
export function createMcpTools(client: SquareClient): McpTool[] {
  const names = uniqueToolNames(ENDPOINT_TABLE);
  return ENDPOINT_TABLE.map((row, index) => buildTool(client, row, names[index] ?? row[2]));
}

/** Default MCP tools bound to a client configured from the environment. */
export const MCP_TOOLS: McpTool[] = createMcpTools(
  new SquareClient({ token: typeof process !== "undefined" ? process.env["SQUARE_ACCESS_TOKEN"] : undefined })
);
