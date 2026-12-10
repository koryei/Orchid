import { z } from "zod";
import {
  ANALYSIS_DOMAINS,
  SymantoClient,
  type ClientOptions,
  type LanguageDetectionResponse,
  type PredictionResults,
  type TopicSentimentResponse,
} from "./client.js";

const PostSchema = z
  .object({
    id: z.string().optional().describe("Identifier of the post, echoed back in the response."),
    language: z
      .string()
      .min(2)
      .describe("ISO-639-1 language code of the text, for example `en`, `de` or `es`."),
    text: z.string().min(1).describe("The text to analyse."),
  })
  .strict();

const PostRequestSchema = z
  .array(PostSchema)
  .min(1)
  .max(32)
  .describe("Between 1 and 32 posts to analyse in a single request.");

const DetectionSchema = z
  .object({
    id: z.string().optional().describe("Identifier of the text, echoed back in the response."),
    text: z.string().min(1).describe("The text whose language should be detected."),
  })
  .strict();

const DetectionRequestSchema = z
  .array(DetectionSchema)
  .min(1)
  .max(64)
  .describe("Between 1 and 64 texts whose language should be detected.");

const AllSchema = z
  .boolean()
  .optional()
  .describe("When true every candidate label is returned with its probability, not only the best one.");

const DomainSchema = z
  .enum(ANALYSIS_DOMAINS)
  .optional()
  .describe("Analysis domain hint that improves extraction: Ecom, Employee, Hotel or Restaurant.");

export const CommunicationInput = z.object({ posts: PostRequestSchema, all: AllSchema }).strict();

export const EkmanEmotionInput = z.object({ posts: PostRequestSchema, all: AllSchema }).strict();

export const EmotionInput = z.object({ posts: PostRequestSchema, all: AllSchema }).strict();

export const LanguageDetectionInput = z.object({ items: DetectionRequestSchema }).strict();

export const PersonalityInput = z.object({ posts: PostRequestSchema, all: AllSchema }).strict();

export const SentimentInput = z.object({ posts: PostRequestSchema, all: AllSchema }).strict();

export const TopicSentimentInput = z
  .object({ posts: PostRequestSchema, domain: DomainSchema })
  .strict();

export type CommunicationInput = z.infer<typeof CommunicationInput>;
export type EkmanEmotionInput = z.infer<typeof EkmanEmotionInput>;
export type EmotionInput = z.infer<typeof EmotionInput>;
export type LanguageDetectionInput = z.infer<typeof LanguageDetectionInput>;
export type PersonalityInput = z.infer<typeof PersonalityInput>;
export type SentimentInput = z.infer<typeof SentimentInput>;
export type TopicSentimentInput = z.infer<typeof TopicSentimentInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createCommunicationTool(
  options: ClientOptions = {}
): McpTool<CommunicationInput, PredictionResults> {
  return {
    name: "communication",
    description:
      "Identify the purpose and writing style of a text. Returns labels such as action-seeking, fact-oriented, information-seeking or self-revealing.",
    method: "POST",
    path: "/communication",
    operationId: "communication",
    inputSchema: CommunicationInput,
    handler: async (input: CommunicationInput): Promise<PredictionResults> => {
      const parsed = CommunicationInput.parse(input);
      return new SymantoClient(options).communication(parsed.posts, { all: parsed.all });
    },
  };
}

export function createEkmanEmotionTool(
  options: ClientOptions = {}
): McpTool<EkmanEmotionInput, PredictionResults> {
  return {
    name: "ekman_emotion",
    description:
      "Detect the emotions of a text based on the Ekman taxonomy: anger, disgust, fear, joy, sadness, surprise or no-emotion.",
    method: "POST",
    path: "/ekman-emotion",
    operationId: "ekman-emotion",
    inputSchema: EkmanEmotionInput,
    handler: async (input: EkmanEmotionInput): Promise<PredictionResults> => {
      const parsed = EkmanEmotionInput.parse(input);
      return new SymantoClient(options).ekmanEmotion(parsed.posts, { all: parsed.all });
    },
  };
}

export function createEmotionTool(
  options: ClientOptions = {}
): McpTool<EmotionInput, PredictionResults> {
  return {
    name: "emotion",
    description:
      "Detect the emotions of a text. Returns labels such as anger, joy, love, sadness, surprise or uncategorized.",
    method: "POST",
    path: "/emotion",
    operationId: "emotion",
    inputSchema: EmotionInput,
    handler: async (input: EmotionInput): Promise<PredictionResults> => {
      const parsed = EmotionInput.parse(input);
      return new SymantoClient(options).emotion(parsed.posts, { all: parsed.all });
    },
  };
}

export function createLanguageDetectionTool(
  options: ClientOptions = {}
): McpTool<LanguageDetectionInput, LanguageDetectionResponse> {
  return {
    name: "language_detection",
    description:
      "Identify the language a text is written in. Returns the ISO language code of the detected language for every submitted text.",
    method: "POST",
    path: "/language-detection",
    operationId: "language-detection",
    inputSchema: LanguageDetectionInput,
    handler: async (input: LanguageDetectionInput): Promise<LanguageDetectionResponse> => {
      const parsed = LanguageDetectionInput.parse(input);
      return new SymantoClient(options).languageDetection(parsed.items);
    },
  };
}

export function createPersonalityTool(
  options: ClientOptions = {}
): McpTool<PersonalityInput, PredictionResults> {
  return {
    name: "personality",
    description:
      "Predict the personality trait of the author of a text. Returns the emotional or rational label with its probability.",
    method: "POST",
    path: "/personality",
    operationId: "personality",
    inputSchema: PersonalityInput,
    handler: async (input: PersonalityInput): Promise<PredictionResults> => {
      const parsed = PersonalityInput.parse(input);
      return new SymantoClient(options).personality(parsed.posts, { all: parsed.all });
    },
  };
}

export function createSentimentTool(
  options: ClientOptions = {}
): McpTool<SentimentInput, PredictionResults> {
  return {
    name: "sentiment",
    description:
      "Evaluate the overall tonality of a text. Returns the positive or negative label with its probability.",
    method: "POST",
    path: "/sentiment",
    operationId: "sentiment",
    inputSchema: SentimentInput,
    handler: async (input: SentimentInput): Promise<PredictionResults> => {
      const parsed = SentimentInput.parse(input);
      return new SymantoClient(options).sentiment(parsed.posts, { all: parsed.all });
    },
  };
}

export function createTopicSentimentTool(
  options: ClientOptions = {}
): McpTool<TopicSentimentInput, TopicSentimentResponse> {
  return {
    name: "topic_sentiment",
    description:
      "Extract the topics of a text and relate each of them to its sentiment, returning per-topic spans, polarities and sentence level breakdowns.",
    method: "POST",
    path: "/topic-sentiment",
    operationId: "topic-sentiment",
    inputSchema: TopicSentimentInput,
    handler: async (input: TopicSentimentInput): Promise<TopicSentimentResponse> => {
      const parsed = TopicSentimentInput.parse(input);
      return new SymantoClient(options).topicSentiment(parsed.posts, { domain: parsed.domain });
    },
  };
}

export const MCP_TOOLS = [
  createCommunicationTool(),
  createEkmanEmotionTool(),
  createEmotionTool(),
  createLanguageDetectionTool(),
  createPersonalityTool(),
  createSentimentTool(),
  createTopicSentimentTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
