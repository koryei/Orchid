import { z } from "zod";
import { StateDataClient, type ClientOptions, type StateAbbreviationResult } from "./client.js";

export const GetStateAbbreviationInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    state: z
      .string()
      .min(1)
      .describe("State (or province) name from which to retrieve the two letter abbreviation."),
  })
  .strict();

export type GetStateAbbreviationInput = z.infer<typeof GetStateAbbreviationInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<StateAbbreviationResult>;
}

export function createGetStateAbbreviationTool(
  options: ClientOptions = {}
): McpTool<GetStateAbbreviationInput> {
  return {
    name: "get_state_abbreviation",
    description:
      "Gets a two-letter abbreviation for a state or province given a permutation of state or province name data.",
    method: "GET",
    path: "/getstateabbreviation",
    operationId: "getstateabbreviation",
    inputSchema: GetStateAbbreviationInput,
    handler: async (input: GetStateAbbreviationInput): Promise<StateAbbreviationResult> => {
      const parsed = GetStateAbbreviationInput.parse(input);
      const client = new StateDataClient(options);
      return client.getStateAbbreviation(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetStateAbbreviationInput>[] = [
  createGetStateAbbreviationTool(),
];

export function findTool(
  name: string
): McpTool<GetStateAbbreviationInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
