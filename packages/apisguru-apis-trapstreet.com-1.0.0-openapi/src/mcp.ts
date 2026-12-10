import { z } from "zod";
import {
  TrapStreetClient,
  type AddressTrapResult,
  type ClientOptions,
} from "./client.js";

export const GetAddressInput = z
  .object({
    address: z
      .string()
      .min(1)
      .describe(
        "Street address to inspect for trap streets, for example \"1600 Amphitheatre Parkway, Mountain View\"."
      ),
  })
  .strict();

export type GetAddressInput = z.infer<typeof GetAddressInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<AddressTrapResult>;
}

export function createGetAddressTool(
  options: ClientOptions = {}
): McpTool<GetAddressInput> {
  return {
    name: "get_address",
    description:
      "Look up an address and report whether it resolves onto a trap street, a fictitious road used by map providers as a copyright trap.",
    method: "GET",
    path: "/{address}",
    operationId: "getAddress",
    inputSchema: GetAddressInput,
    handler: async (input: GetAddressInput): Promise<AddressTrapResult> => {
      const parsed = GetAddressInput.parse(input);
      const client = new TrapStreetClient(options);
      return client.getAddress(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetAddressInput>[] = [
  createGetAddressTool(),
];

export function findTool(name: string): McpTool<GetAddressInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
