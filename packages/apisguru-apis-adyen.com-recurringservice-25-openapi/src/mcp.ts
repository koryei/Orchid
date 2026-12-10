/**
 * Semantic MCP server for the Adyen Recurring API (v25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecurringServiceClient,
  type DisableRequest,
  type JsonObject,
  type NotifyShopperRequest,
  type RecurringDetailsRequest,
  type ScheduleAccountUpdaterRequest,
} from "./client";

const addressSchema = z.object({
  city: z.string().max(3000).optional().describe("The name of the city."),
  country: z
    .string()
    .min(2)
    .max(2)
    .optional()
    .describe("Two-character ISO-3166-1 alpha-2 country code; use 'ZZ' when unknown."),
  houseNumberOrName: z.string().max(3000).optional().describe("The house number or name."),
  postalCode: z.string().optional().describe("Postal code of the address."),
  stateOrProvince: z
    .string()
    .optional()
    .describe("Two-character ISO 3166-2 state or province code."),
  street: z.string().max(3000).optional().describe("The street name, without the house number."),
});

const cardSchema = z.object({
  cvc: z.string().min(1).max(20).optional().describe("Card verification code, 1-20 characters."),
  expiryMonth: z.string().min(1).max(2).optional().describe("Two-digit expiry month, e.g. '03'."),
  expiryYear: z.string().min(4).max(4).optional().describe("Four-digit expiry year, e.g. '2030'."),
  holderName: z.string().min(1).max(50).optional().describe("Name of the cardholder."),
  issueNumber: z.string().min(1).max(2).optional().describe("Issue number for UK debit cards."),
  number: z
    .string()
    .min(4)
    .max(19)
    .optional()
    .describe("Card number without separators, 4-19 characters."),
  startMonth: z.string().min(1).max(2).optional().describe("Start month for UK debit cards."),
  startYear: z.string().min(4).max(4).optional().describe("Start year for UK debit cards."),
});

const amountSchema = z.object({
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const nameSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
});

const recurringSchema = z.object({
  contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
  recurringDetailName: z.string().optional(),
  tokenService: z
    .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
    .optional(),
});

const tokenDetailsSchema = z.object({
  tokenData: z.record(z.string()).optional(),
  tokenDataType: z.string().optional(),
});

const bankAccountSchema = z.object({
  bankAccountNumber: z.string().optional(),
  bankCity: z.string().optional(),
  bankLocationId: z.string().optional(),
  bankName: z.string().optional(),
  bic: z.string().optional(),
  countryCode: z.string().optional(),
  iban: z.string().optional(),
  ownerName: z.string().optional(),
  taxId: z.string().optional(),
});

const storedCardSchema = z.object({
  cvc: z.string().optional(),
  expiryMonth: z.string().optional(),
  expiryYear: z.string().optional(),
  holderName: z.string().optional(),
  issueNumber: z.string().optional(),
  number: z.string().optional().describe("Only the last four digits are returned."),
  startMonth: z.string().optional(),
  startYear: z.string().optional(),
});

const recurringDetailSchema = z.object({
  additionalData: z.record(z.string()).optional(),
  alias: z.string().optional(),
  aliasType: z.string().optional(),
  bank: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: storedCardSchema.optional(),
  contractTypes: z.array(z.string()).optional(),
  creationDate: z.string().optional(),
  firstPspReference: z.string().optional(),
  name: z.string().optional(),
  paymentMethodVariant: z.string().optional(),
  recurringDetailReference: z.string().optional(),
  shopperName: nameSchema.optional(),
  socialSecurityNumber: z.string().optional(),
  tokenDetails: tokenDetailsSchema.optional(),
  variant: z.string().optional(),
});

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RecurringServiceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RecurringServiceClient) => Promise<unknown>;
}

let sharedClient: RecurringServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RecurringServiceClient {
  if (sharedClient === null) {
    sharedClient = new RecurringServiceClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: RecurringServiceClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Reusable Zod schemas describing the spec's data model. */
export const MCP_SCHEMAS = {
  address: addressSchema,
  amount: amountSchema,
  bankAccount: bankAccountSchema,
  card: cardSchema,
  name: nameSchema,
  recurring: recurringSchema,
  recurringDetail: recurringDetailSchema,
  storedCard: storedCardSchema,
  tokenDetails: tokenDetailsSchema,
} as const;

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "disable",
    description:
      "Disables stored payment details so a shopper is no longer charged with this recurring detail ID.",
    method: "POST",
    path: "/disable",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("Your merchant account."),
      shopperReference: z
        .string()
        .min(1)
        .describe("Shopper ID, identical to the one used in the initial payment."),
      contract: z
        .string()
        .optional()
        .describe("Comma-separated combination of ONECLICK, RECURRING and PAYOUT."),
      recurringDetailReference: z
        .string()
        .optional()
        .describe("Recurring detail ID; when omitted the whole contract is disabled."),
    }),
    handler: (input, client) => client.disable(input as DisableRequest),
  }),
  defineTool({
    name: "listRecurringDetails",
    description:
      "Lists the stored payment details for a shopper so the recurring detail ID can be reused for authorisations.",
    method: "POST",
    path: "/listRecurringDetails",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      shopperReference: z
        .string()
        .min(1)
        .describe("The reference that uniquely identifies the shopper."),
      recurring: recurringSchema
        .optional()
        .describe("Contract type container to filter the retrieved details."),
    }),
    handler: (input, client) => client.listRecurringDetails(input as RecurringDetailsRequest),
  }),
  defineTool({
    name: "notifyShopper",
    description:
      "Asks the issuer to notify the shopper about an upcoming recurring payment (local acquiring in India).",
    method: "POST",
    path: "/notifyShopper",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      shopperReference: z.string().min(1).describe("Shopper ID from the initial payment."),
      amount: amountSchema.describe("The amount of the upcoming payment."),
      reference: z.string().min(1).describe("Pre-debit notification reference, mandatory."),
      billingDate: z.string().optional().describe("Debit date in YYYY-MM-DD format."),
      billingSequenceNumber: z
        .string()
        .optional()
        .describe("Sequence of the debit, depends on frequency and billing attempts rule."),
      displayedReference: z
        .string()
        .optional()
        .describe("Reference displayed to the shopper; maps to reference when missing."),
      recurringDetailReference: z.string().optional().describe("Token created for the shopper."),
      storedPaymentMethodId: z.string().optional().describe("Stored payment method reference."),
    }),
    handler: (input, client) => client.notifyShopper(input as NotifyShopperRequest),
  }),
  defineTool({
    name: "scheduleAccountUpdater",
    description:
      "Schedules a run of the Account Updater using either card data or a recurring detail reference.",
    method: "POST",
    path: "/scheduleAccountUpdater",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("Account of the merchant."),
      reference: z.string().min(1).describe("A merchant supplied reference for the call."),
      additionalData: z
        .record(z.string())
        .optional()
        .describe("Additional data required for a particular request."),
      card: cardSchema
        .optional()
        .describe("Card data; optional when shopperReference and detail reference are given."),
      selectedRecurringDetailReference: z
        .string()
        .optional()
        .describe("Selected recurring detail reference; optional when card is provided."),
      shopperReference: z
        .string()
        .optional()
        .describe("Owner of the recurring contract; optional when card is provided."),
    }),
    handler: (input, client) =>
      client.scheduleAccountUpdater(input as ScheduleAccountUpdaterRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RecurringServiceClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
