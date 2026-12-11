import { z } from "zod";
import { ENDPOINT_ROWS } from "./endpoints";
import { AdsenseClient, type ClientOptions } from "./client";
import type { EndpointArgs, EndpointRow } from "./types";

/** Path placeholder names of a path template, e.g. `/a/{b}/c/{d}` -> ["b", "d"]. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

/** Strict Zod schema generated from a row's path parameters. */
export function buildInputSchema(row: EndpointRow): z.ZodObject<{ params: z.ZodObject<Record<string, z.ZodString>> }> {
  const shape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const params = z.object(shape).strict().describe(`Path parameters for ${row[1]}`);
  return z.object({ params }).strict();
}

/** One semantic MCP tool: strict input schema plus an executable handler. */
export interface McpTool {
  name: string;
  method: string;
  path: string;
  operationId: string;
  description: string;
  inputSchema: z.ZodObject<{ params: z.ZodObject<Record<string, z.ZodString>> }>;
  handler: (input: unknown) => Promise<unknown>;
}

/** Create the MCP tools backed by `client`. */
export function createMcpTools(client: AdsenseClient): McpTool[] {
  return ENDPOINT_ROWS.map((row) => {
    const inputSchema = buildInputSchema(row);
    return {
      name: row[2].replace(/\./g, "__"),
      method: row[0],
      path: row[1],
      operationId: row[2],
      description: `${row[2]}: ${row[0]} ${row[1]}`,
      inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = inputSchema.parse(input);
        const args: EndpointArgs = { params: { ...parsed.params } };
        return client.request(row[0], row[1], args);
      },
    };
  });
}

/** MCP tools bound to a default client (no token, default base URL). */
export const MCP_TOOLS: McpTool[] = createMcpTools(new AdsenseClient());

/** Find a tool by operation id. */
export function findTool(operationId: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.operationId === operationId);
}

/** MCP server definition: a client factory plus the generated tools. */
export interface McpServer {
  name: string;
  version: string;
  tools: McpTool[];
  client: AdsenseClient;
}

/** Build an MCP server whose tools talk to `options.baseUrl`. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const client = new AdsenseClient(options);
  return {
    name: "adsense-v1.4",
    version: "1.4.0",
    tools: createMcpTools(client),
    client,
  };
}
