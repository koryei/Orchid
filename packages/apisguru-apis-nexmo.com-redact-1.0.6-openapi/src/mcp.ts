import { z } from "zod";
import {
  RedactClient,
  type ClientOptions,
  type RedactResult,
} from "./client.js";

export const RedactTransactionInput = z
  .object({
    id: z
      .string()
      .min(1)
      .describe("The transaction ID to redact, for example 209ab3c7536542b91e8b5aef032f6861."),
    product: z
      .enum(["sms", "voice", "number-insight", "verify", "verify-sdk", "messages"])
      .describe("Product name that the supplied ID relates to."),
    type: z
      .enum(["inbound", "outbound"])
      .optional()
      .describe("Direction of the message. Required when redacting SMS data; defaults to outbound."),
  })
  .strict();

export type RedactTransactionInput = z.infer<typeof RedactTransactionInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<RedactResult>;
}

export function createRedactMessageTool(options: ClientOptions = {}): McpTool<RedactTransactionInput> {
  return {
    name: "redact_message",
    description:
      "Permanently redact private information from a stored transaction record for a given product (SMS, Voice, Number Insight, Verify, Messages).",
    method: "POST",
    path: "/transaction",
    operationId: "redact-message",
    inputSchema: RedactTransactionInput,
    handler: async (input: RedactTransactionInput): Promise<RedactResult> => {
      const parsed = RedactTransactionInput.parse(input);
      const client = new RedactClient(options);
      return client.redactTransaction(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<RedactTransactionInput>[] = [createRedactMessageTool()];

export function findTool(name: string): McpTool<RedactTransactionInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
