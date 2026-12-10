import { z } from "zod";
import {
  FlightStatusClient,
  type ClientOptions,
  type DatedFlightsResponse,
} from "./client.js";

export const GetFlightsStatusInput = z
  .object({
    carrierCode: z
      .string()
      .regex(/^[A-Za-z0-9]{2,3}$/)
      .describe(
        "2 to 3-character IATA carrier code of the airline operating the flight (e.g. TP)."
      ),
    flightNumber: z
      .string()
      .regex(/^[0-9]{1,4}$/)
      .describe("1 to 4-digit number of the flight (e.g. 487)."),
    scheduledDepartureDate: z
      .string()
      .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)
      .describe("Scheduled departure date of the flight, local to the departure airport, format YYYY-MM-DD."),
    operationalSuffix: z
      .string()
      .regex(/^[A-Za-z]$/)
      .optional()
      .describe(
        "1-letter operational suffix assigned by the carrier to differentiate flights in case of a delay changing the departure date (e.g. A)."
      ),
  })
  .strict();

export type GetFlightsStatusInput = z.infer<typeof GetFlightsStatusInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetFlightsStatusTool(
  options: ClientOptions = {}
): McpTool<GetFlightsStatusInput, DatedFlightsResponse> {
  return {
    name: "get_flights_status",
    description:
      "Retrieves the on-demand status of a unique flight (departure/arrival timings, terminals, gates, legs and segments) by carrier code, flight number and scheduled departure date.",
    method: "GET",
    path: "/schedule/flights",
    operationId: "getFlightsStatus",
    inputSchema: GetFlightsStatusInput,
    handler: async (input: GetFlightsStatusInput): Promise<DatedFlightsResponse> => {
      const parsed = GetFlightsStatusInput.parse(input);
      const client = new FlightStatusClient(options);
      return client.getFlightsStatus(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetFlightsStatusInput, DatedFlightsResponse>[] = [
  createGetFlightsStatusTool(),
];

export function findTool(
  name: string
): McpTool<GetFlightsStatusInput, DatedFlightsResponse> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
