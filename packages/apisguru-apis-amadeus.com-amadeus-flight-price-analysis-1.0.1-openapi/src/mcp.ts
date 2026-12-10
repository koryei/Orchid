/**
 * Semantic MCP server for the Amadeus Flight Price Analysis API (v1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FlightPriceAnalysisClient,
  type ItineraryPriceMetricsParams,
  type JsonObject,
} from "./client";

const iataCodeSchema = z
  .string()
  .length(3)
  .regex(/^[a-zA-Z]{3}$/, "IATA codes are exactly three letters")
  .describe("Three-letter IATA airport or city code, e.g. MAD.");

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates use the ISO 8601 YYYY-MM-DD format")
  .describe("Date in ISO 8601 YYYY-MM-DD format, e.g. 2021-03-21.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: FlightPriceAnalysisClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FlightPriceAnalysisClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: FlightPriceAnalysisClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: FlightPriceAnalysisClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FlightPriceAnalysisClient {
  if (sharedClient === null) {
    sharedClient = new FlightPriceAnalysisClient();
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
    handler: (input: unknown, client?: FlightPriceAnalysisClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "get_itinerary_price_metrics",
    description:
      "Returns quartile price metrics (minimum, first, medium, third, maximum) for an itinerary between two airports on a departure date, in the requested currency and for one-way or round trips.",
    method: "GET",
    path: "/analytics/itinerary-price-metrics",
    inputSchema: z.object({
      originIataCode: iataCodeSchema.describe(
        "IATA code of the airport the traveler departs from."
      ),
      destinationIataCode: iataCodeSchema.describe(
        "IATA code of the airport the traveler is going to."
      ),
      departureDate: isoDateSchema.describe(
        "Departure date of the itinerary in ISO 8601 YYYY-MM-DD format."
      ),
      currencyCode: z
        .string()
        .length(3)
        .regex(/^[a-zA-Z]{3}$/, "Currency codes are exactly three letters")
        .optional()
        .describe("Preferred display currency in ISO 4217 format. Defaults to EUR."),
      oneWay: z
        .boolean()
        .optional()
        .describe("true for a one way trip, false for a round trip. Defaults to false."),
    }),
    handler: (input, client) =>
      client.getItineraryPriceMetrics(input as ItineraryPriceMetricsParams),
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
  client?: FlightPriceAnalysisClient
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
