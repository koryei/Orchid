import { z } from "zod";
import { ApiCenterClient, createClient } from "./client";
import type { RequestOptions } from "./client";
import { ENDPOINT_ROWS, hasBody, hasFilter, pathParams } from "./endpoints";
import type { EndpointRow } from "./endpoints";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: unknown) => Promise<unknown>;
}

const toSnake = (value: string): string =>
  value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();

const describeRow = (row: EndpointRow): string =>
  `${row[0]} ${row[1]} (Azure API Center ${row[2]}). ` +
  `Path parameters: ${pathParams(row[1]).join(", ") || "none"}.`;

/**
 * Build a strict Zod schema straight from the path template and row flags.
 * `subscriptionId` is optional because the client is normally constructed
 * with the subscription it targets; every other path parameter is required.
 */
export const buildInputSchema = (row: EndpointRow): z.ZodObject<z.ZodRawShape> => {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(row[1])) {
    const field = z.string().min(1).describe(`${name} path parameter`);
    shape[name] = name === "subscriptionId" ? field.optional() : field;
  }
  if (hasFilter(row)) {
    shape["$filter"] = z.string().min(1).optional().describe("OData $filter expression");
  }
  if (hasBody(row)) {
    shape["body"] = z.record(z.string(), z.unknown()).describe("JSON request body");
  }
  return z.object(shape).strict();
};

const buildHandler =
  (client: ApiCenterClient, row: EndpointRow) =>
  async (input: unknown): Promise<unknown> => {
    const schema = buildInputSchema(row);
    const parsed = schema.parse(input ?? {});
    const params: Record<string, string> = {};
    for (const name of pathParams(row[1])) {
      const value = parsed[name];
      if (typeof value === "string") params[name] = value;
    }
    const query: Record<string, string | undefined> = {};
    if (hasFilter(row)) {
      const filter = parsed["$filter"];
      if (typeof filter === "string") query["$filter"] = filter;
    }
    const options: RequestOptions = { pathParams: params, query };
    if (hasBody(row)) options.body = parsed["body"];
    const response = await client.invoke(row[2], options);
    return { status: response.status, data: response.data };
  };

/** Materialise every MCP tool for a client instance. */
export const createMcpTools = (client: ApiCenterClient): McpTool[] =>
  ENDPOINT_ROWS.map((row) => ({
    name: toSnake(row[2]),
    description: describeRow(row),
    method: row[0],
    path: row[1],
    operationId: row[2],
    inputSchema: buildInputSchema(row),
    handler: buildHandler(client, row),
  }));

const defaultClient = createClient();

/** Semantic MCP tools covering 100% of the specification's operations. */
export const MCP_TOOLS: McpTool[] = createMcpTools(defaultClient);

/** Minimal MCP server surface: list tools and dispatch a call by name. */
export const createMcpServer = (client: ApiCenterClient = defaultClient) => {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    tools,
    listTools: (): Array<Pick<McpTool, "name" | "description" | "inputSchema">> =>
      tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
    callTool: async (name: string, input: unknown): Promise<unknown> => {
      const tool = byName.get(name);
      if (tool === undefined) throw new Error(`Unknown MCP tool: ${name}`);
      return await tool.handler(input);
    },
  };
};
