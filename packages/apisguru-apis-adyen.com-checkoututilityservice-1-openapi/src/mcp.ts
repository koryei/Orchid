import { z } from "zod";
import {
  CheckoutUtilityClient,
  type CheckoutUtilityResponse,
  type ClientOptions,
} from "./client.js";

export const CreateOriginKeysInput = z
  .object({
    originDomains: z
      .array(z.string().min(1))
      .min(1)
      .describe("The list of origin domains, for which origin keys are requested."),
    apiKey: z
      .string()
      .min(1)
      .optional()
      .describe("Checkout API key sent as the X-API-Key header. Falls back to the client option when omitted."),
  })
  .strict();

export type CreateOriginKeysInput = z.infer<typeof CreateOriginKeysInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CheckoutUtilityResponse>;
}

export function createOriginKeysTool(options: ClientOptions = {}): McpTool<CreateOriginKeysInput> {
  return {
    name: "create_origin_keys",
    description:
      "Create originKey values for one or more merchant domains by calling the Adyen Checkout Utility Service.",
    method: "POST",
    path: "/originKeys",
    operationId: "post_originKeys",
    inputSchema: CreateOriginKeysInput,
    handler: async (input: CreateOriginKeysInput): Promise<CheckoutUtilityResponse> => {
      const parsed = CreateOriginKeysInput.parse(input);
      const client = new CheckoutUtilityClient({
        ...options,
        apiKey: parsed.apiKey ?? options.apiKey,
      });
      return client.createOriginKeys({ originDomains: parsed.originDomains });
    },
  };
}

export const MCP_TOOLS: ReadonlyArray<McpTool<CreateOriginKeysInput>> = [createOriginKeysTool()];

export function findTool(name: string): McpTool<CreateOriginKeysInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
