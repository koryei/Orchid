import { z } from "zod";
import {
  NumbersClient,
  type AvailableNumbers,
  type ClientOptions,
  type InboundNumbers,
  type NumberDetailsUpdate,
  type ResponseStatus,
} from "./client.js";

const CountryCode = z
  .string()
  .length(2)
  .describe("Two character country code in ISO 3166-1 alpha-2 format, for example GB.");

const Msisdn = z.string().min(1).describe("The inbound number in E.164 international format.");

const SearchPattern = z
  .union([z.literal(0), z.literal(1), z.literal(2)])
  .describe("Matching strategy: 0 starts with, 1 contains, 2 ends with the pattern.");

const PageSize = z.number().int().min(1).max(100).describe("Page size, at most 100.");
const PageIndex = z.number().int().min(1).describe("Page index, starting at 1.");

export const ListOwnedNumbersInput = z
  .object({
    application_id: z.string().min(1).optional().describe("Return only numbers for this Application."),
    has_application: z
      .boolean()
      .optional()
      .describe("Filter on whether the number is assigned to an Application."),
    country: CountryCode.optional(),
    pattern: z.string().min(1).optional().describe("Number pattern to search for."),
    search_pattern: SearchPattern.optional(),
    size: PageSize.optional(),
    index: PageIndex.optional(),
  })
  .strict();

export const BuyNumberInput = z
  .object({
    country: CountryCode,
    msisdn: Msisdn,
    target_api_key: z
      .string()
      .min(1)
      .optional()
      .describe("API key of the subaccount to act on, when acting on a subaccount."),
  })
  .strict();

export const CancelNumberInput = BuyNumberInput;

export const SearchAvailableNumbersInput = z
  .object({
    country: CountryCode,
    type: z
      .enum(["landline", "mobile-lvn", "landline-toll-free"])
      .optional()
      .describe("Filter by number type."),
    pattern: z.string().min(1).optional().describe("Number pattern to search for."),
    search_pattern: SearchPattern.optional(),
    features: z
      .enum(["SMS", "VOICE", "SMS,VOICE", "MMS", "SMS,MMS", "VOICE,MMS", "SMS,MMS,VOICE"])
      .optional()
      .describe("Comma-separated capabilities the number must support."),
    size: PageSize.optional(),
    index: PageIndex.optional(),
  })
  .strict();

export const UpdateNumberInput = z
  .object({
    app_id: z.string().min(1).optional().describe("Application that handles inbound traffic."),
    country: CountryCode,
    msisdn: Msisdn,
    messagesCallbackType: z.literal("app").optional().describe("Deprecated: use app_id instead."),
    messagesCallbackValue: z
      .string()
      .min(1)
      .optional()
      .describe("Deprecated: Application ID of the Messages application."),
    moHttpUrl: z
      .string()
      .optional()
      .describe("Webhook URI handling inbound messages. An empty string removes the webhook."),
    moSmppSysType: z.string().min(1).optional().describe("System type for the SMPP client."),
    voiceCallbackType: z
      .enum(["sip", "tel", "app"])
      .optional()
      .describe("Where inbound voice calls are forwarded."),
    voiceCallbackValue: z
      .string()
      .min(1)
      .optional()
      .describe("SIP URI or telephone number used with voiceCallbackType."),
    voiceStatusCallback: z.string().min(1).optional().describe("Webhook URI for call status."),
  })
  .strict();

export type ListOwnedNumbersInput = z.infer<typeof ListOwnedNumbersInput>;
export type BuyNumberInput = z.infer<typeof BuyNumberInput>;
export type CancelNumberInput = z.infer<typeof CancelNumberInput>;
export type SearchAvailableNumbersInput = z.infer<typeof SearchAvailableNumbersInput>;
export type UpdateNumberInput = z.infer<typeof UpdateNumberInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createListOwnedNumbersTool(
  options: ClientOptions = {}
): McpTool<ListOwnedNumbersInput, InboundNumbers> {
  return {
    name: "list_owned_numbers",
    description:
      "Retrieve all inbound numbers associated with the Vonage account, optionally filtered by country, pattern or Application.",
    method: "GET",
    path: "/account/numbers",
    operationId: "getOwnedNumbers",
    inputSchema: ListOwnedNumbersInput,
    handler: async (input: ListOwnedNumbersInput): Promise<InboundNumbers> => {
      const parsed = ListOwnedNumbersInput.parse(input);
      return new NumbersClient(options).listOwnedNumbers(parsed);
    },
  };
}

export function createBuyNumberTool(options: ClientOptions = {}): McpTool<BuyNumberInput, ResponseStatus> {
  return {
    name: "buy_number",
    description: "Purchase a specific inbound number for the account.",
    method: "POST",
    path: "/number/buy",
    operationId: "buyANumber",
    inputSchema: BuyNumberInput,
    handler: async (input: BuyNumberInput): Promise<ResponseStatus> => {
      const parsed = BuyNumberInput.parse(input);
      return new NumbersClient(options).buyNumber(parsed);
    },
  };
}

export function createCancelNumberTool(
  options: ClientOptions = {}
): McpTool<CancelNumberInput, ResponseStatus> {
  return {
    name: "cancel_number",
    description: "Cancel the subscription for a specific inbound number.",
    method: "POST",
    path: "/number/cancel",
    operationId: "cancelANumber",
    inputSchema: CancelNumberInput,
    handler: async (input: CancelNumberInput): Promise<ResponseStatus> => {
      const parsed = CancelNumberInput.parse(input);
      return new NumbersClient(options).cancelNumber(parsed);
    },
  };
}

export function createSearchAvailableNumbersTool(
  options: ClientOptions = {}
): McpTool<SearchAvailableNumbersInput, AvailableNumbers> {
  return {
    name: "search_available_numbers",
    description: "Retrieve inbound numbers available for purchase in a country.",
    method: "GET",
    path: "/number/search",
    operationId: "getAvailableNumbers",
    inputSchema: SearchAvailableNumbersInput,
    handler: async (input: SearchAvailableNumbersInput): Promise<AvailableNumbers> => {
      const parsed = SearchAvailableNumbersInput.parse(input);
      return new NumbersClient(options).searchAvailableNumbers(parsed);
    },
  };
}

export function createUpdateNumberTool(
  options: ClientOptions = {}
): McpTool<UpdateNumberInput, ResponseStatus> {
  return {
    name: "update_number",
    description:
      "Change the behaviour of a number you own: webhooks, Application binding, voice and message callbacks.",
    method: "POST",
    path: "/number/update",
    operationId: "updateANumber",
    inputSchema: UpdateNumberInput,
    handler: async (input: UpdateNumberInput): Promise<ResponseStatus> => {
      const parsed = UpdateNumberInput.parse(input);
      const details: NumberDetailsUpdate = parsed;
      return new NumbersClient(options).updateNumber(details);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createListOwnedNumbersTool() as McpTool<unknown, unknown>,
  createBuyNumberTool() as McpTool<unknown, unknown>,
  createCancelNumberTool() as McpTool<unknown, unknown>,
  createSearchAvailableNumbersTool() as McpTool<unknown, unknown>,
  createUpdateNumberTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
