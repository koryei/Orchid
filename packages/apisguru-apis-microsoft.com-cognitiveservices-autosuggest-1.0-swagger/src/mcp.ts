import { z } from "zod";
import {
  AutoSuggestClient,
  type ClientOptions,
  type Suggestions,
} from "./client.js";

export const AutoSuggestInput = z
  .object({
    subscriptionKey: z
      .string()
      .min(1)
      .describe("Cognitive Services subscription key sent as the Ocp-Apim-Subscription-Key header."),
    q: z.string().min(1).describe("The user's search term used as the root text for suggestions."),
    cc: z
      .string()
      .length(2)
      .optional()
      .describe("2-character country code of the results market; mutually exclusive with mkt."),
    mkt: z
      .string()
      .min(1)
      .optional()
      .describe("Market where the results come from, for example en-us; mutually exclusive with cc."),
    safeSearch: z
      .enum(["Off", "Moderate", "Strict"])
      .optional()
      .describe("Filter suggestions for adult content."),
    setLang: z
      .string()
      .min(1)
      .optional()
      .describe("UI language as an ISO 639-1 code; mutually exclusive with acceptLanguage."),
    responseFormat: z
      .array(z.enum(["Json", "JsonLd"]))
      .min(1)
      .optional()
      .describe("Media type to use for the response body."),
    accept: z
      .string()
      .min(1)
      .optional()
      .describe("Accept header media type, application/json or application/ld+json."),
    acceptLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Comma delimited language preference list for UI strings."),
    pragma: z
      .string()
      .min(1)
      .optional()
      .describe("Set to no-cache to prevent Bing from returning cached content."),
    userAgent: z
      .string()
      .min(1)
      .optional()
      .describe("User agent originating the request."),
    clientId: z
      .string()
      .min(1)
      .optional()
      .describe("Stable Bing generated client id persisted across requests."),
    clientIp: z
      .string()
      .min(1)
      .optional()
      .describe("IPv4 or IPv6 address of the client device."),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Semicolon delimited key:value pairs describing the client's geographical location."),
    bingApisSdk: z
      .enum(["true"])
      .optional()
      .describe("Swagger compliance activation flag; defaults to true."),
  })
  .strict();

export type AutoSuggestInput = z.infer<typeof AutoSuggestInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<Suggestions>;
}

export function createAutoSuggestTool(options: ClientOptions = {}): McpTool<AutoSuggestInput> {
  return {
    name: "auto_suggest",
    description:
      "Send a root search text to Bing AutoSuggest and get back grouped query suggestions with display text, query text and search kind.",
    method: "GET",
    path: "/Suggestions",
    operationId: "AutoSuggest",
    inputSchema: AutoSuggestInput,
    handler: async (input: AutoSuggestInput): Promise<Suggestions> => {
      const parsed = AutoSuggestInput.parse(input);
      const client = new AutoSuggestClient(options);
      return client.autoSuggest(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<AutoSuggestInput>[] = [createAutoSuggestTool()];

export function findTool(name: string): McpTool<AutoSuggestInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
