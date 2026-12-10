import { z } from "zod";
import { AddressMatchClient, type AddressMatchKey, type ClientOptions } from "./client.js";

export const GetAddressMatchInput = z
  .object({
    license: z.string().min(1).describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    address: z.string().min(1).describe("Address from which to generate similarity key"),
  })
  .strict();

export type GetAddressMatchInput = z.infer<typeof GetAddressMatchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<AddressMatchKey>;
}

export function createGetAddressMatchTool(options: ClientOptions = {}): McpTool<GetAddressMatchInput> {
  return {
    name: "get_address_match",
    description:
      "Generate a similarity key for street address data so records can be deduplicated, fuzzy matched or merged across datasets.",
    method: "GET",
    path: "/getaddressmatch",
    operationId: "getaddressmatch",
    inputSchema: GetAddressMatchInput,
    handler: async (input: GetAddressMatchInput): Promise<AddressMatchKey> => {
      const parsed = GetAddressMatchInput.parse(input);
      const client = new AddressMatchClient(options);
      return client.getAddressMatch(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetAddressMatchInput>[] = [createGetAddressMatchTool()];

export function findTool(name: string): McpTool<GetAddressMatchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
