import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailabilityResponse,
  type ClientOptions,
  type GetFlightAvailabilitiesQuery,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Flight Availabilities Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-flight-availabilities-search-1.0.2-swagger";
const SERVER_VERSION = "1.0.2";

const dateTimeSchema = z
  .object({
    date: z.string().min(1).describe("Date in ISO 8601 YYYY-MM-DD format"),
    time: z.string().min(1).optional().describe("Local time in hh:mm:ss format"),
  })
  .strict();

const originDestinationSchema = z
  .object({
    id: z.string().min(1).optional().describe("Identifier of the origin / destination"),
    originLocationCode: z.string().min(1).optional().describe("Origin city or airport IATA code"),
    destinationLocationCode: z
      .string()
      .min(1)
      .optional()
      .describe("Destination city or airport IATA code"),
    includedConnectionPoints: z
      .array(z.string().min(1))
      .min(1)
      .max(2)
      .optional()
      .describe("Connection points every returned offer must go through"),
    excludedConnectionPoints: z
      .array(z.string().min(1))
      .min(1)
      .max(3)
      .optional()
      .describe("Connection points excluded from the results"),
    departureDateTime: dateTimeSchema.optional(),
    arrivalDateTime: dateTimeSchema.optional(),
  })
  .strict();

const travelerTypeSchema = z.enum([
  "ADULT",
  "CHILD",
  "SENIOR",
  "YOUNG",
  "HELD_INFANT",
  "SEATED_INFANT",
  "STUDENT",
]);

const travelerSchema = z
  .object({
    id: z.string().min(1).describe("Identifier of the traveler"),
    travelerType: travelerTypeSchema.describe("Type of traveler"),
    associatedAdultId: z
      .string()
      .min(1)
      .optional()
      .describe("Adult traveler id sharing the seat (HELD_INFANT only)"),
  })
  .strict();

const cabinRestrictionSchema = z
  .object({
    cabin: z.enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"]).optional(),
    originDestinationIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const flightFiltersSchema = z
  .object({
    cabinRestrictions: z.array(cabinRestrictionSchema).min(1).max(6).optional(),
    carrierRestrictions: z
      .object({
        blacklistedInEUAllowed: z.boolean().optional(),
        excludedCarrierCodes: z.array(z.string().min(1)).min(1).max(99).optional(),
        includedCarrierCodes: z.array(z.string().min(1)).min(1).max(99).optional(),
      })
      .strict()
      .optional(),
    connectionRestriction: z
      .object({
        airportChangeAllowed: z.boolean().optional(),
        maxNumberOfConnections: z.number().min(0).max(2).optional(),
        technicalStopsAllowed: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const searchCriteriaSchema = z
  .object({
    excludeAllotments: z.boolean().optional(),
    flightFilters: flightFiltersSchema.optional(),
    class: z.string().min(1).optional(),
    includeClosedContent: z.boolean().optional(),
  })
  .strict();

const searchSchema = z
  .object({
    httpMethodOverride: z
      .string()
      .min(1)
      .optional()
      .describe("Value of the required X-HTTP-Method-Override header (defaults to GET)"),
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("OAuth2 bearer token for the Authorization header"),
    data: z
      .object({
        originDestinations: z
          .array(originDestinationSchema)
          .min(1)
          .max(6)
          .describe("Origins and destinations in chronological order"),
        travelers: z.array(travelerSchema).min(1).max(18).describe("Travelers of the journey"),
        sources: z
          .array(z.enum(["GDS"]))
          .min(1)
          .describe("Sources to query (GDS: full service carriers)"),
        searchCriteria: searchCriteriaSchema.optional(),
      })
      .strict()
      .describe("the availability search payload"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "search_flight_availabilities",
      description:
        "Return the list of flight availabilities based on posted searching criteria via POST /shopping/availability/flight-availabilities.",
      method: "POST",
      path: "/shopping/availability/flight-availabilities",
      operationId: "searchFlightAvailabilities",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<AvailabilityResponse> => {
          const body: GetFlightAvailabilitiesQuery = {
            originDestinations: parsed.data.originDestinations,
            travelers: parsed.data.travelers,
            sources: parsed.data.sources,
            ...(parsed.data.searchCriteria === undefined
              ? {}
              : { searchCriteria: parsed.data.searchCriteria }),
          };
          return client.searchFlightAvailabilities(
            body,
            {
              ...(parsed.httpMethodOverride === undefined
                ? {}
                : { httpMethodOverride: parsed.httpMethodOverride }),
              ...(parsed.accessToken === undefined ? {} : { accessToken: parsed.accessToken }),
            }
          );
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
