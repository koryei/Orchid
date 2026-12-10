/**
 * Semantic MCP server for the Adyen Test Cards API (v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TestCardClient,
  type CreateTestCardRangesRequest,
  type CreateTestCardRangesResult,
  type SDKConfig,
  type TestCardExpiryMonth,
  type TestCardRange,
} from "./client";

const expiryMonthSchema = z.enum([
  "APRIL",
  "AUGUST",
  "DECEMBER",
  "FEBRUARY",
  "JANUARY",
  "JULY",
  "JUNE",
  "MARCH",
  "MAY",
  "NOVEMBER",
  "OCTOBER",
  "SEPTEMBER",
]);

const avsAddressSchema = z
  .object({
    streetAddress: z.string().min(1).optional().describe("Street and house number of the card holder address."),
    zip: z.string().min(1).optional().describe("Zip or postal code of the card holder address."),
  })
  .strict();

const testCardRangeSchema = z
  .object({
    address: avsAddressSchema.optional().describe("AVS-compliant billing address of the card holder."),
    cardHolderName: z.string().min(1).describe("Name of the card holder as printed on the card."),
    cvc: z
      .string()
      .regex(/^\d{3,4}$/)
      .optional()
      .describe("Security code of the test card range, 3 or 4 digits."),
    expiryMonth: expiryMonthSchema.describe("Expiry month of the test card range."),
    expiryYear: z.number().int().min(2000).max(2100).describe("Expiry year of the test card range."),
    rangeEnd: z
      .string()
      .regex(/^\d{6,19}$/)
      .describe("Last card number of the range (inclusive), 6 to 19 digits."),
    rangeStart: z
      .string()
      .regex(/^\d{6,19}$/)
      .describe("First card number of the range (inclusive), 6 to 19 digits."),
    threeDDirectoryServerResponse: z
      .enum(["N", "U", "Y"])
      .optional()
      .describe("3D Secure enrollment response: Y available, N not enrolled, U unable to authenticate."),
    threeDPassword: z.string().optional().describe("Password used for 3D Secure authentication."),
    threeDUsername: z.string().optional().describe("Username used for 3D Secure authentication."),
  })
  .strict();

export const createTestCardRangesInput = z
  .object({
    accountCode: z.string().min(1).describe("Code of the account that owns the test card ranges."),
    accountTypeCode: z
      .string()
      .min(1)
      .describe("Type of the account: Company or MerchantAccount (case-sensitive)."),
    testCardRanges: z.array(testCardRangeSchema).min(1).describe("Test card ranges to create."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new TestCardClient(config);
  return [
    {
      name: "createTestCardRanges",
      description: "Creates one or more custom Adyen test card ranges for a merchant account or company account.",
      method: "POST",
      path: "/createTestCardRanges",
      inputSchema: createTestCardRangesInput,
      handler: async (input: unknown): Promise<CreateTestCardRangesResult> => {
        const parsed = createTestCardRangesInput.parse(input);
        const ranges: TestCardRange[] = parsed.testCardRanges.map((range) => ({
          cardHolderName: range.cardHolderName,
          expiryMonth: range.expiryMonth as TestCardExpiryMonth,
          expiryYear: range.expiryYear,
          rangeStart: range.rangeStart,
          rangeEnd: range.rangeEnd,
          ...(range.address ? { address: range.address } : {}),
          ...(range.cvc ? { cvc: range.cvc } : {}),
          ...(range.threeDDirectoryServerResponse
            ? { threeDDirectoryServerResponse: range.threeDDirectoryServerResponse }
            : {}),
          ...(range.threeDPassword ? { threeDPassword: range.threeDPassword } : {}),
          ...(range.threeDUsername ? { threeDUsername: range.threeDUsername } : {}),
        }));
        const body: CreateTestCardRangesRequest = {
          accountCode: parsed.accountCode,
          accountTypeCode: parsed.accountTypeCode,
          testCardRanges: ranges,
        };
        return client.createTestCardRanges(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
