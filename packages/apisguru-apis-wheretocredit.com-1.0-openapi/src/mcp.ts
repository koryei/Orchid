/**
 * Semantic MCP server for the Where to Credit API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  WhereToCreditClient,
  type CalculateResult,
  type ClientOptions,
  type Program,
} from "./client.js";

const iataCode = (label: string): z.ZodString =>
  z
    .string()
    .length(2)
    .regex(/^[A-Za-z0-9]{2}$/, { message: `${label} must be a two-letter IATA carrier code` })
    .describe(`${label}: two-letter IATA carrier code, for example UA.`);

const airportCode = (label: string): z.ZodString =>
  z
    .string()
    .length(3)
    .regex(/^[A-Za-z]{3}$/, { message: `${label} must be a three-letter IATA airport code` })
    .describe(`${label}: three-letter IATA airport code, for example SFO.`);

export const segmentInput = z
  .object({
    bookingClass: z
      .string()
      .min(1)
      .max(2)
      .describe("Single-letter booking class used to determine the earning rate, for example Y."),
    carrier: iataCode("carrier"),
    departure: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("Departure date-time in ISO 8601; picks the earnings chart in effect at departure."),
    destination: airportCode("destination"),
    distance: z
      .number()
      .nonnegative()
      .optional()
      .describe("Segment distance in miles; computed from origin/destination when omitted."),
    flightNumber: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Airline flight number, used by charts restricted to specific flight numbers."),
    operatingCarrier: iataCode("operatingCarrier").optional(),
    origin: airportCode("origin"),
  })
  .strict();

export const itineraryInput = z
  .object({
    baseFareUSD: z
      .number()
      .nonnegative()
      .optional()
      .describe("Fare amount in USD used for revenue program earning; default 0."),
    id: z.string().optional().describe("Caller-supplied identifier echoed back in the result."),
    segments: z.array(segmentInput).min(1).describe("Segments of the itinerary; one per flight or stopover."),
    ticketingCarrier: iataCode("ticketingCarrier")
      .optional()
      .describe("Ticketing/plating carrier; leaving it blank excludes revenue programs."),
  })
  .strict();

/** Body input for POST /api/1.0/calculate. */
export const calculateInput = z
  .array(itineraryInput)
  .min(1)
  .describe("Collection of itineraries to calculate miles for in a single request.");

/** Input for GET /api/1.0/programs (no parameters). */
export const programsInput = z.object({}).strict();

export type CalculateInput = z.infer<typeof calculateInput>;
export type ProgramsInput = z.infer<typeof programsInput>;
export type SegmentInput = z.infer<typeof segmentInput>;
export type ItineraryInput = z.infer<typeof itineraryInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: WhereToCreditClient): readonly McpTool[] {
  return [
    {
      name: "wheretocredit_calculate",
      description:
        "Calculates the number of miles earned for every frequent flyer program for each itinerary sent, returning per-program totals with success flags.",
      method: "POST",
      path: "/api/1.0/calculate",
      operationId: "Calculate_Calculate",
      inputSchema: calculateInput,
      handler: async (input: unknown): Promise<CalculateResult[]> => client.calculate(calculateInput.parse(input)),
    },
    {
      name: "wheretocredit_programs",
      description:
        "Lists all supported frequent flyer programs, including their identifiers, denominations, associated airline codes and tier names.",
      method: "GET",
      path: "/api/1.0/programs",
      operationId: "Programs_GetPrograms",
      inputSchema: programsInput,
      handler: async (input: unknown): Promise<Program[]> => {
        programsInput.parse(input);
        return client.getPrograms();
      },
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new WhereToCreditClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new WhereToCreditClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
