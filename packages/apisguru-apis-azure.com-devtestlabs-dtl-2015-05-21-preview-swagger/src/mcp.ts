import { z } from "zod";
import { DevTestLabsClient, type ClientOptions } from "./client.js";
import { ENDPOINT_TABLE, pathParamsOf, type EndpointRow } from "./endpoints/table.js";

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(queryValue)
  .optional()
  .describe("Query string parameters such as $filter, $top or $orderBy.");

const bodySchema = z.unknown().describe("JSON request body for operations that define one.");

export interface McpToolInput {
  pathParams: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: McpToolInput) => Promise<unknown>;
}

export function toToolName(operationId: string): string {
  return `devtestlabs_${operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()}`;
}

export function describeOperation(row: EndpointRow): string {
  return `${row[0]} ${row[1]} (${row[2]}) on the Azure DevTest Labs REST API 2015-05-21-preview.`;
}

export function buildInputSchema(row: EndpointRow): z.ZodType<McpToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {
    pathParams: z.object(
      Object.fromEntries(
        pathParamsOf(row[1]).map((name) => [name, z.string().min(1).describe(`Path parameter ${name}.`)])
      )
    ),
    query: querySchema,
  };
  if (row[3] === 1) {
    shape.body = bodySchema;
  }
  return z.object(shape) as unknown as z.ZodType<McpToolInput>;
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new DevTestLabsClient(options);
  return ENDPOINT_TABLE.map((row: EndpointRow): McpTool => {
    const inputSchema = buildInputSchema(row);
    return {
      name: toToolName(row[2]),
      description: describeOperation(row),
      method: row[0],
      path: row[1],
      operationId: row[2],
      inputSchema,
      handler: async (input: McpToolInput): Promise<unknown> => {
        const parsed = inputSchema.parse(input);
        return client.callOperation(row[2], {
          pathParams: parsed.pathParams,
          query: parsed.query,
          body: parsed.body,
        });
      },
    };
  });
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
