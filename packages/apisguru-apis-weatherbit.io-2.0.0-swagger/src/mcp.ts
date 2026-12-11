import { z } from "zod";
import { WeatherbitClient } from "./client.ts";
import { ENDPOINT_TABLE, operationIdOf, splitPath, templateNames } from "./endpoints/index.ts";
import type { ParamValue } from "./endpoints/index.ts";

/** Content block returned by a tool handler. */
export interface McpToolContent {
  type: "text";
  text: string;
}

/** Result envelope returned by every tool handler. */
export interface McpToolResult {
  content: McpToolContent[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
}

/** A semantic MCP tool wrapping exactly one OpenAPI operation. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodObject<Record<string, z.ZodTypeAny>>;
  handler: (args: unknown) => Promise<McpToolResult>;
}

const scalar = z.union([z.string(), z.number()]);

const extraQuerySchema = z
  .record(z.union([z.string(), z.number()]))
  .optional()
  .describe("Extra query parameters such as units, lang, days, hours, start_date or end_date.");

const apiKeySchema = z
  .string()
  .optional()
  .describe("Registered Weatherbit API key; falls back to the client configuration.");

/** Build a strict Zod object schema from a table row's templates. */
function buildSchema(pathWithQuery: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const { path, query } = splitPath(pathWithQuery);
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const name of templateNames(path)) {
    shape[name] = scalar.describe(`Path parameter ${name}.`);
  }
  for (const name of templateNames(query)) {
    shape[name] = scalar.describe(`Query parameter ${name}.`);
  }
  shape.query = extraQuerySchema;
  shape.apiKey = apiKeySchema;
  shape.callback = z.string().optional().describe("JSONP callback name.");

  return z.object(shape);
}

function asParamRecord(value: Record<string, unknown>): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" || typeof entry === "number") out[key] = entry;
  }
  return out;
}

/**
 * Create a semantic MCP server: one tool per OpenAPI operation with a strict
 * Zod input schema generated from the operation's path and query templates.
 */
export function createMcpServer(client: WeatherbitClient): McpTool[] {
  return ENDPOINT_TABLE.map(([method, path]) => {
    const operationId = operationIdOf(method, path);
    const { path: plainPath, query } = splitPath(path);
    const pathNames = templateNames(plainPath);
    const queryNames = templateNames(query);
    const inputSchema = buildSchema(path);

    return {
      name: operationId,
      description: `${method} ${path} - Weatherbit ${plainPath} operation.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (args: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(args ?? {});
        if (!parsed.success) {
          return {
            isError: true,
            content: [{ type: "text", text: `Invalid arguments for ${operationId}: ${parsed.error.message}` }],
          };
        }

        const raw = parsed.data as Record<string, unknown>;
        const all = asParamRecord(raw);
        const pathParams: Record<string, ParamValue> = {};
        const queryParams: Record<string, ParamValue> = {};

        for (const name of pathNames) {
          const value = all[name];
          if (value !== undefined) pathParams[name] = value;
        }
        for (const name of queryNames) {
          const value = all[name];
          if (value !== undefined) queryParams[name] = value;
        }

        const extra = raw.query;
        if (extra && typeof extra === "object") {
          Object.assign(queryParams, asParamRecord(extra as Record<string, unknown>));
        }
        if (all.callback !== undefined) queryParams.callback = all.callback;
        if (all.apiKey !== undefined) queryParams.key = all.apiKey;

        const response = await client.request(method, path, { pathParams, query: queryParams });
        return {
          content: [{ type: "text", text: JSON.stringify(response.data) }],
          structuredContent: { status: response.status, url: response.url },
        };
      },
    };
  });
}

const defaultClient = new WeatherbitClient({
  apiKey: typeof process === "undefined" ? undefined : process.env.WEATHERBIT_API_KEY,
});

/** Semantic MCP server covering 100% of the Weatherbit OpenAPI operations. */
export const MCP_TOOLS: McpTool[] = createMcpServer(defaultClient);

/** Look up one tool by name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
