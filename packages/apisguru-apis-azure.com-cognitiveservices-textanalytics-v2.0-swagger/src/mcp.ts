import { z } from "zod";
import {
  TextAnalyticsClient,
  type ClientOptions,
  type EntitiesBatchResult,
  type KeyPhraseBatchResult,
  type LanguageBatchResult,
  type SentimentBatchResult,
} from "./client.js";

export const InputSchema = z
  .object({
    id: z.string().min(1).describe("Unique, non-empty document identifier."),
    text: z.string().describe("Text of the document to analyze."),
  })
  .strict();

export const MultiLanguageInputSchema = z
  .object({
    id: z.string().min(1).describe("Unique, non-empty document identifier."),
    language: z
      .string()
      .min(2)
      .optional()
      .describe('Two letter ISO 639-1 language code, for example "en" or "es".'),
    text: z.string().describe("Text of the document to analyze."),
  })
  .strict();

export const BatchInputSchema = z
  .object({
    documents: z.array(InputSchema).min(1).describe("Documents to analyze.").optional(),
  })
  .strict();

export const MultiLanguageBatchInputSchema = z
  .object({
    documents: z
      .array(MultiLanguageInputSchema)
      .min(1)
      .describe("Documents to analyze, each with an optional language hint.")
      .optional(),
  })
  .strict();

export type InputInput = z.infer<typeof InputSchema>;
export type MultiLanguageInputInput = z.infer<typeof MultiLanguageInputSchema>;
export type BatchInputInput = z.infer<typeof BatchInputSchema>;
export type MultiLanguageBatchInputInput = z.infer<typeof MultiLanguageBatchInputSchema>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createEntitiesTool(
  options: ClientOptions = {}
): McpTool<MultiLanguageBatchInputInput, EntitiesBatchResult> {
  return {
    name: "entities",
    description:
      "Return the recognized named entities (people, places, organizations, and more) for every document in the batch.",
    method: "POST",
    path: "/entities",
    operationId: "Entities",
    inputSchema: MultiLanguageBatchInputSchema,
    handler: async (input: MultiLanguageBatchInputInput): Promise<EntitiesBatchResult> => {
      const parsed = MultiLanguageBatchInputSchema.parse(input);
      return new TextAnalyticsClient(options).entities(parsed);
    },
  };
}

export function createKeyPhrasesTool(
  options: ClientOptions = {}
): McpTool<MultiLanguageBatchInputInput, KeyPhraseBatchResult> {
  return {
    name: "key_phrases",
    description:
      "Return the list of strings denoting the key talking points in the text of every document in the batch.",
    method: "POST",
    path: "/keyPhrases",
    operationId: "Key Phrases",
    inputSchema: MultiLanguageBatchInputSchema,
    handler: async (input: MultiLanguageBatchInputInput): Promise<KeyPhraseBatchResult> => {
      const parsed = MultiLanguageBatchInputSchema.parse(input);
      return new TextAnalyticsClient(options).keyPhrases(parsed);
    },
  };
}

export function createDetectLanguageTool(
  options: ClientOptions = {}
): McpTool<BatchInputInput, LanguageBatchResult> {
  return {
    name: "detect_language",
    description:
      "Detect the language of every document in the batch and return the ISO 639-1 name with a confidence score between 0 and 1.",
    method: "POST",
    path: "/languages",
    operationId: "Detect Language",
    inputSchema: BatchInputSchema,
    handler: async (input: BatchInputInput): Promise<LanguageBatchResult> => {
      const parsed = BatchInputSchema.parse(input);
      return new TextAnalyticsClient(options).detectLanguage(parsed);
    },
  };
}

export function createSentimentTool(
  options: ClientOptions = {}
): McpTool<MultiLanguageBatchInputInput, SentimentBatchResult> {
  return {
    name: "sentiment",
    description:
      "Score the sentiment of every document in the batch between 0 (negative) and 1 (positive), where 0.5 indicates neutral text.",
    method: "POST",
    path: "/sentiment",
    operationId: "Sentiment",
    inputSchema: MultiLanguageBatchInputSchema,
    handler: async (input: MultiLanguageBatchInputInput): Promise<SentimentBatchResult> => {
      const parsed = MultiLanguageBatchInputSchema.parse(input);
      return new TextAnalyticsClient(options).sentiment(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createEntitiesTool(),
  createKeyPhrasesTool(),
  createDetectLanguageTool(),
  createSentimentTool(),
] as const;

export function findTool(name: string): (typeof MCP_TOOLS)[number] | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
