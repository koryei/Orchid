/**
 * Semantic MCP server for the Amazon Forecast Query Service (2018-06-26).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { ForecastQueryClient, type Filters, type JsonObject } from "./client";

const forecastArnSchema = z
  .string()
  .max(256)
  .regex(/^arn:([a-z\d-]+):forecast:.*:.*:.+$/)
  .describe(
    "ARN of the forecast to query, e.g. arn:aws:forecast:us-east-1:123456789012:forecast/my_forecast."
  );

const whatIfForecastArnSchema = z
  .string()
  .max(300)
  .regex(/^arn:([a-z\d-]+):forecast:.*:.*:.+$/)
  .describe(
    "ARN of the what-if forecast, e.g. arn:aws:forecast:us-east-1:123456789012:whatifforecast/my_whatif."
  );

const dateTimeSchema = z
  .string()
  .describe("ISO-8601 date-time without zone, e.g. 2015-01-01T08:00:00.");

const filtersSchema = z
  .record(z.string().max(256), z.string().max(256))
  .refine((value) => Object.keys(value).length >= 1 && Object.keys(value).length <= 50, {
    message: "Filters must contain between 1 and 50 entries",
  })
  .describe(
    'Filtering criteria as attribute name to value, e.g. {"item_id": "client_21"}. Keys are item_id or a forecast dimension.'
  );

const nextTokenSchema = z
  .string()
  .min(1)
  .max(3000)
  .describe("Token from a truncated response, used to retrieve the next set of results.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ForecastQueryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ForecastQueryClient) => Promise<unknown>;
}

let sharedClient: ForecastQueryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ForecastQueryClient {
  if (sharedClient === null) {
    sharedClient = new ForecastQueryClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ForecastQueryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "QueryForecast",
    description:
      "Retrieves a forecast for a single item, filtered by the supplied criteria, optionally bounded by a start and end date.",
    method: "POST",
    path: "/#X-Amz-Target=AmazonForecastRuntime.QueryForecast",
    inputSchema: z.object({
      ForecastArn: forecastArnSchema,
      Filters: filtersSchema,
      StartDate: dateTimeSchema.optional(),
      EndDate: dateTimeSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.queryForecast(input),
  }),
  defineTool({
    name: "QueryWhatIfForecast",
    description:
      "Retrieves a what-if forecast for a single item, filtered by the supplied criteria, optionally bounded by a start and end date.",
    method: "POST",
    path: "/#X-Amz-Target=AmazonForecastRuntime.QueryWhatIfForecast",
    inputSchema: z.object({
      WhatIfForecastArn: whatIfForecastArnSchema,
      Filters: filtersSchema,
      StartDate: dateTimeSchema.optional(),
      EndDate: dateTimeSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.queryWhatIfForecast(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ForecastQueryClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Filter map re-exported for tool consumers. */
export type ForecastQueryFilters = Filters;
