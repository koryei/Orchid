import { z } from "zod";
import { LookupsClient, type ClientOptions, type PhoneNumber } from "./client.js";

export const FetchPhoneNumberInput = z
  .object({
    phoneNumber: z
      .string()
      .min(1)
      .describe(
        "The phone number to lookup in E.164 format, which consists of a + followed by the country code and subscriber number.",
      ),
    countryCode: z
      .string()
      .min(2)
      .max(2)
      .optional()
      .describe(
        "The ISO 3166-1 alpha-2 country code of the phone number. Used to disambiguate numbers supplied in national format.",
      ),
    type: z
      .array(z.enum(["carrier", "caller-name"]))
      .optional()
      .describe(
        "The type of information to return: carrier costs $0.005 per lookup, caller-name is US only and costs $0.01 per lookup. Supply both to retrieve both.",
      ),
    addOns: z
      .array(z.string().min(1))
      .optional()
      .describe("The unique_name of one or more Add-ons to invoke for this lookup."),
    addOnsData: z
      .record(z.string())
      .optional()
      .describe("Add-on specific data keyed by Add-on unique_name; content depends on the Add-on."),
  })
  .strict();

export type FetchPhoneNumberInput = z.infer<typeof FetchPhoneNumberInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<PhoneNumber>;
}

export function createFetchPhoneNumberTool(
  options: ClientOptions = {},
): McpTool<FetchPhoneNumberInput> {
  return {
    name: "fetch_phone_number",
    description:
      "Look up a phone number and return its carrier, caller name, national format and ISO country code.",
    method: "GET",
    path: "/v1/PhoneNumbers/{PhoneNumber}",
    operationId: "FetchPhoneNumber",
    inputSchema: FetchPhoneNumberInput,
    handler: async (input: FetchPhoneNumberInput): Promise<PhoneNumber> => {
      const parsed = FetchPhoneNumberInput.parse(input);
      const client = new LookupsClient(options);
      return client.fetchPhoneNumber(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<FetchPhoneNumberInput>[] = [createFetchPhoneNumberTool()];

export function findTool(name: string): McpTool<FetchPhoneNumberInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
