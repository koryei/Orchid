import { z } from "zod";
import {
  NtropyClient,
  type BusinessBatch,
  type ClientOptions,
  type ConsumerBatch,
} from "./client.js";

export const BatchIdInput = z
  .object({
    id: z
      .string()
      .min(1)
      .describe("(Required) Batch id returned when the classification batch was submitted."),
  })
  .strict();

export type BatchIdInput = z.infer<typeof BatchIdInput>;

export function createBusinessBatchTool(options: ClientOptions = {}) {
  return {
    name: "get_business_batch",
    description:
      "Get a batch of business transaction classification results, including merchant, labels, logo and website per transaction.",
    method: "GET",
    path: "/classifier/business/batch/{id}",
    operationId: "getABatchOfBusinessTransactionClassificationResults",
    inputSchema: BatchIdInput,
    handler: async (input: BatchIdInput): Promise<BusinessBatch> => {
      const parsed = BatchIdInput.parse(input);
      return new NtropyClient(options).getBusinessBatch(parsed);
    },
  };
}

export function createConsumerBatchTool(options: ClientOptions = {}) {
  return {
    name: "get_consumer_batch",
    description:
      "Get a batch of consumer transaction classification results, including merchant, labels, contact, location, person and rating per transaction.",
    method: "GET",
    path: "/classifier/consumer/batch/{id}",
    operationId: "getABatchOfConsumerTransactionClassificationResults",
    inputSchema: BatchIdInput,
    handler: async (input: BatchIdInput): Promise<ConsumerBatch> => {
      const parsed = BatchIdInput.parse(input);
      return new NtropyClient(options).getConsumerBatch(parsed);
    },
  };
}

export const MCP_TOOLS = [createBusinessBatchTool(), createConsumerBatchTool()] as const;

export type McpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
