import { z } from "zod";
import {
  FullNameMatchClient,
  type ClientOptions,
  type FullNameMatchResponse,
} from "./client.js";

export const GetFullNameMatchInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register."),
    fullname: z
      .string()
      .min(1)
      .describe("Full name from which to generate the similarity key, first and last in one field."),
  })
  .strict();

export type GetFullNameMatchInput = z.infer<typeof GetFullNameMatchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<FullNameMatchResponse>;
}

export function createGetFullNameMatchTool(
  options: ClientOptions = {}
): McpTool<GetFullNameMatchInput> {
  return {
    name: "get_full_name_match_similarity_key",
    description:
      "Gets a similarity key for matching purposes for full name data, where first and last name are part of the same field. Use the key for deduplication, fuzzy matching or dataset merging.",
    method: "GET",
    path: "/getfullnamematch",
    operationId: "getfullnamematch",
    inputSchema: GetFullNameMatchInput,
    handler: async (input: GetFullNameMatchInput): Promise<FullNameMatchResponse> => {
      const parsed = GetFullNameMatchInput.parse(input);
      const client = new FullNameMatchClient(options);
      return client.getFullNameMatch(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetFullNameMatchInput>[] = [createGetFullNameMatchTool()];

export function findTool(name: string): McpTool<GetFullNameMatchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
