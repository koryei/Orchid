import { z } from "zod";
import {
  SpellCheckClient,
  type ClientOptions,
  type SpellCheck,
  type SpellCheckParams,
} from "./client.js";

export const SpellCheckInput = z
  .object({
    text: z
      .string()
      .min(1)
      .describe(
        "The text string to check for spelling and grammar errors. Combined with the context strings it may not exceed 10,000 characters."
      ),
    preContextText: z
      .string()
      .min(1)
      .optional()
      .describe("Context text that precedes the checked string; not itself spell checked."),
    postContextText: z
      .string()
      .min(1)
      .optional()
      .describe("Context text that follows the checked string; not itself spell checked."),
    mode: z
      .enum(["proof", "spell"])
      .optional()
      .describe("proof finds most spelling and grammar mistakes; spell finds only spelling mistakes."),
    market: z
      .string()
      .min(1)
      .optional()
      .describe("Market for the results, for example en-US. Mutually exclusive with countryCode."),
    countryCode: z
      .string()
      .min(1)
      .optional()
      .describe("Two character country code; this API supports only us. Mutually exclusive with market."),
    setLang: z
      .string()
      .min(1)
      .optional()
      .describe("ISO 639-1 language code for user interface strings, for example en."),
    actionType: z
      .enum(["Edit", "Load"])
      .optional()
      .describe("Edit for an interactive session, Load for a page load."),
    appName: z.string().min(1).optional().describe("Unique app name previously registered with Bing."),
    clientMachineName: z
      .string()
      .min(1)
      .optional()
      .describe("Unique name of the device issuing the request."),
    docId: z.string().min(1).optional().describe("Unique identifier of the document the text belongs to."),
    sessionId: z.string().min(1).optional().describe("Unique identifier of the user session."),
    userId: z.string().min(1).optional().describe("Unique identifier of the user."),
    subscriptionKey: z
      .string()
      .min(1)
      .optional()
      .describe("Cognitive Services subscription key; falls back to the client configuration."),
    accept: z
      .string()
      .min(1)
      .optional()
      .describe("Response media type: application/json (default) or application/ld+json."),
    acceptLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Comma delimited list of languages for user interface strings; requires countryCode."),
    pragma: z
      .string()
      .min(1)
      .optional()
      .describe("Set to no-cache to prevent Bing from returning cached content."),
    userAgent: z.string().min(1).optional().describe("User agent string of the originating request."),
    clientId: z
      .string()
      .min(1)
      .optional()
      .describe("Bing generated client identifier persisted across requests for a user and device."),
    clientIp: z.string().min(1).optional().describe("IPv4 or IPv6 address of the client device."),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Semicolon delimited key/value pairs such as lat:47.6;long:-122.3;re:22 describing the client location."),
  })
  .strict();

export type SpellCheckInput = z.infer<typeof SpellCheckInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<SpellCheck>;
}

export function createSpellCheckTool(options: ClientOptions = {}): McpTool<SpellCheckInput> {
  return {
    name: "spell_check",
    description:
      "Check a text string for contextual spelling and grammar errors and return the flagged tokens with ranked suggestions.",
    method: "POST",
    path: "/spellcheck",
    operationId: "SpellChecker",
    inputSchema: SpellCheckInput,
    handler: async (input: SpellCheckInput): Promise<SpellCheck> => {
      const parsed = SpellCheckInput.parse(input);
      const client = new SpellCheckClient(options);
      const params: SpellCheckParams = {
        text: parsed.text,
        preContextText: parsed.preContextText,
        postContextText: parsed.postContextText,
        mode: parsed.mode,
        market: parsed.market,
        countryCode: parsed.countryCode,
        setLang: parsed.setLang,
        actionType: parsed.actionType,
        appName: parsed.appName,
        clientMachineName: parsed.clientMachineName,
        docId: parsed.docId,
        sessionId: parsed.sessionId,
        userId: parsed.userId,
        subscriptionKey: parsed.subscriptionKey,
        accept: parsed.accept,
        acceptLanguage: parsed.acceptLanguage,
        pragma: parsed.pragma,
        userAgent: parsed.userAgent,
        clientId: parsed.clientId,
        clientIp: parsed.clientIp,
        location: parsed.location,
      };
      return client.spellCheck(params);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<SpellCheckInput>[] = [createSpellCheckTool()];

export function findTool(name: string): McpTool<SpellCheckInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
