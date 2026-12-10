import { z } from "zod";
import {
  NumberInsightClient,
  type AdvancedInsightResponse,
  type AsyncInsightResponse,
  type BasicInsightResponse,
  type ClientOptions,
  type InsightPayload,
  type StandardInsightResponse,
} from "./client.js";

const FormatSchema = z
  .enum(["json", "xml"])
  .default("json")
  .describe("The format of the response: json or xml.");

const CredentialsShape = {
  apiKey: z
    .string()
    .min(1)
    .optional()
    .describe("Vonage API key. Falls back to the client credentials."),
  apiSecret: z
    .string()
    .min(1)
    .optional()
    .describe("Vonage API secret. Falls back to the client credentials."),
};

const NumberSchema = z
  .string()
  .min(1)
  .regex(/^[0-9-+()\s]*$/, "number must contain only digits, spaces, dashes, plus and parentheses")
  .describe("A single phone number to inspect, in national or international format.");

const CountrySchema = z
  .string()
  .regex(/^[A-Z]{2}$/, "country must be an ISO 3166-1 alpha-2 code in upper case")
  .optional()
  .describe("Two character ISO 3166-1 alpha-2 country code, for example GB or US.");

const CnamSchema = z
  .boolean()
  .optional()
  .describe("Look up the owner name of a US number. Incurs an additional charge.");

const IpSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Deprecated IP address hint. Carriers no longer return reliable IP data.");

export const BasicInsightInput = z
  .object({
    number: NumberSchema,
    country: CountrySchema,
    format: FormatSchema.optional(),
    ...CredentialsShape,
  })
  .strict();

export const StandardInsightInput = z
  .object({
    number: NumberSchema,
    country: CountrySchema,
    cnam: CnamSchema,
    format: FormatSchema.optional(),
    ...CredentialsShape,
  })
  .strict();

export const AdvancedInsightInput = z
  .object({
    number: NumberSchema,
    country: CountrySchema,
    cnam: CnamSchema,
    ip: IpSchema,
    realTimeData: z
      .boolean()
      .optional()
      .describe("Request real time carrier data in the response."),
    format: FormatSchema.optional(),
    ...CredentialsShape,
  })
  .strict();

export const AsyncAdvancedInsightInput = z
  .object({
    callback: z
      .string()
      .min(1)
      .describe("The callback URL that receives the asynchronous lookup result."),
    number: NumberSchema,
    country: CountrySchema,
    cnam: CnamSchema,
    ip: IpSchema,
    format: FormatSchema.optional(),
    ...CredentialsShape,
  })
  .strict();

export type BasicInsightInput = z.infer<typeof BasicInsightInput>;
export type StandardInsightInput = z.infer<typeof StandardInsightInput>;
export type AdvancedInsightInput = z.infer<typeof AdvancedInsightInput>;
export type AsyncAdvancedInsightInput = z.infer<typeof AsyncAdvancedInsightInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type NumberInsightTool =
  | McpTool<BasicInsightInput, InsightPayload<BasicInsightResponse>>
  | McpTool<StandardInsightInput, InsightPayload<StandardInsightResponse>>
  | McpTool<AdvancedInsightInput, InsightPayload<AdvancedInsightResponse>>
  | McpTool<AsyncAdvancedInsightInput, InsightPayload<AsyncInsightResponse>>;

export function createBasicTool(
  options: ClientOptions = {}
): McpTool<BasicInsightInput, InsightPayload<BasicInsightResponse>> {
  return {
    name: "number_insight_basic",
    description:
      "Basic Number Insight: validates a phone number and returns its international and national formatting plus country details.",
    method: "GET",
    path: "/basic/{format}",
    operationId: "getNumberInsightBasic",
    inputSchema: BasicInsightInput,
    handler: async (
      input: BasicInsightInput
    ): Promise<InsightPayload<BasicInsightResponse>> => {
      const parsed = BasicInsightInput.parse(input);
      return new NumberInsightClient(options).basic({
        number: parsed.number,
        country: parsed.country,
        format: parsed.format,
        apiKey: parsed.apiKey,
        apiSecret: parsed.apiSecret,
      });
    },
  };
}

export function createStandardTool(
  options: ClientOptions = {}
): McpTool<StandardInsightInput, InsightPayload<StandardInsightResponse>> {
  return {
    name: "number_insight_standard",
    description:
      "Standard Number Insight: adds carrier, porting and optional caller name information to the basic lookup.",
    method: "GET",
    path: "/standard/{format}",
    operationId: "getNumberInsightStandard",
    inputSchema: StandardInsightInput,
    handler: async (
      input: StandardInsightInput
    ): Promise<InsightPayload<StandardInsightResponse>> => {
      const parsed = StandardInsightInput.parse(input);
      return new NumberInsightClient(options).standard({
        number: parsed.number,
        country: parsed.country,
        cnam: parsed.cnam,
        format: parsed.format,
        apiKey: parsed.apiKey,
        apiSecret: parsed.apiSecret,
      });
    },
  };
}

export function createAdvancedTool(
  options: ClientOptions = {}
): McpTool<AdvancedInsightInput, InsightPayload<AdvancedInsightResponse>> {
  return {
    name: "number_insight_advanced",
    description:
      "Advanced Number Insight (sync): adds reachability, roaming, validity and real time data to the standard lookup.",
    method: "GET",
    path: "/advanced/{format}",
    operationId: "getNumberInsightAdvanced",
    inputSchema: AdvancedInsightInput,
    handler: async (
      input: AdvancedInsightInput
    ): Promise<InsightPayload<AdvancedInsightResponse>> => {
      const parsed = AdvancedInsightInput.parse(input);
      return new NumberInsightClient(options).advanced({
        number: parsed.number,
        country: parsed.country,
        cnam: parsed.cnam,
        ip: parsed.ip,
        realTimeData: parsed.realTimeData,
        format: parsed.format,
        apiKey: parsed.apiKey,
        apiSecret: parsed.apiSecret,
      });
    },
  };
}

export function createAdvancedAsyncTool(
  options: ClientOptions = {}
): McpTool<AsyncAdvancedInsightInput, InsightPayload<AsyncInsightResponse>> {
  return {
    name: "number_insight_advanced_async",
    description:
      "Advanced Number Insight (async): schedules an advanced lookup and delivers the result to the supplied callback URL.",
    method: "GET",
    path: "/advanced/async/{format}",
    operationId: "getNumberInsightAsync",
    inputSchema: AsyncAdvancedInsightInput,
    handler: async (
      input: AsyncAdvancedInsightInput
    ): Promise<InsightPayload<AsyncInsightResponse>> => {
      const parsed = AsyncAdvancedInsightInput.parse(input);
      return new NumberInsightClient(options).advancedAsync({
        callback: parsed.callback,
        number: parsed.number,
        country: parsed.country,
        cnam: parsed.cnam,
        ip: parsed.ip,
        format: parsed.format,
        apiKey: parsed.apiKey,
        apiSecret: parsed.apiSecret,
      });
    },
  };
}

export const MCP_TOOLS: readonly NumberInsightTool[] = [
  createAdvancedAsyncTool(),
  createAdvancedTool(),
  createBasicTool(),
  createStandardTool(),
];

export function findTool(name: string): NumberInsightTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
