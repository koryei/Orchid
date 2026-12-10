import { z } from "zod";
import { AirportClient, type Airport, type ClientOptions } from "./client.js";

export const GetAirportInput = z
  .object({
    icaoCode: z
      .string()
      .min(1)
      .describe("ICAO code of the airport, for example EDDM, EDDF or EDDL. Case insensitive."),
  })
  .strict();

export type GetAirportInput = z.infer<typeof GetAirportInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<Airport>;
}

export function createGetAirportTool(options: ClientOptions = {}): McpTool<GetAirportInput> {
  return {
    name: "get_airport",
    description:
      "Look up an airport by its ICAO code and return its name, website URL and last update timestamp.",
    method: "GET",
    path: "/airportsapi/v1/airports/{icao_code}",
    operationId: "AirportApi_getAirport",
    inputSchema: GetAirportInput,
    handler: async (input: GetAirportInput): Promise<Airport> => {
      const parsed = GetAirportInput.parse(input);
      const client = new AirportClient(options);
      return client.getAirport(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetAirportInput>[] = [createGetAirportTool()];

export function findTool(name: string): McpTool<GetAirportInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
