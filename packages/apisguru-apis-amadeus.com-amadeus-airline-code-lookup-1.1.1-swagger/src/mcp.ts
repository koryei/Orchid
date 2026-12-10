import { z } from "zod";
import {
  AirlineCodeLookupClient,
  type AirlinesCollection,
  type ClientOptions,
} from "./client.js";

export const GetAirlinesInput = z
  .object({
    airlineCodes: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9, -]+$/)
      .optional()
      .describe(
        "Code of the airline following IATA or ICAO standard. Several airlines can be selected at once by sending a comma separated list (e.g. AF,SWA)."
      ),
  })
  .strict();

export type GetAirlinesInput = z.infer<typeof GetAirlinesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetAirlinesTool(options: ClientOptions = {}): McpTool<GetAirlinesInput, AirlinesCollection> {
  return {
    name: "get_airlines",
    description:
      "Returns airlines information (business name, common name, IATA code, ICAO code), optionally filtered by a comma separated list of airline codes.",
    method: "GET",
    path: "/reference-data/airlines",
    operationId: "getairlines",
    inputSchema: GetAirlinesInput,
    handler: async (input: GetAirlinesInput): Promise<AirlinesCollection> => {
      const parsed = GetAirlinesInput.parse(input);
      const client = new AirlineCodeLookupClient(options);
      return client.getAirlines(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetAirlinesInput, AirlinesCollection>[] = [createGetAirlinesTool()];

export function findTool(name: string): McpTool<GetAirlinesInput, AirlinesCollection> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
