/**
 * Semantic MCP server for the Adyen Recurring API (v68).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecurringServiceClient,
  type CreatePermitRequest,
  type DisablePermitRequest,
  type DisableRequest,
  type JsonObject,
  type NotifyShopperRequest,
  type RecurringDetailsRequest,
  type ScheduleAccountUpdaterRequest,
} from "./client";

const amountSchema = z.object({
  currency: z.string().min(3).max(3).describe("Three-character ISO currency code, e.g. 'EUR'."),
  value: z.number().int().describe("Amount in minor units, e.g. 1000 for EUR 10.00."),
});

const addressSchema = z.object({
  street: z.string().max(3000).describe("The street name, without the house number."),
  houseNumberOrName: z.string().max(3000).describe("The house number or name."),
  city: z.string().max(3000).describe("The city name."),
  country: z.string().min(2).max(2).describe("ISO two-character country code, or 'ZZ' if unknown."),
  postalCode: z
    .string()
    .describe("Postal code: up to five digits in the US, up to ten characters elsewhere."),
  stateOrProvince: z
    .string()
    .optional()
    .describe("ISO 3166-2 state or province code; required for US and CA."),
});

const cardSchema = z.object({
  cvc: z.string().min(1).max(20).optional().describe("Card verification code."),
  expiryMonth: z.string().min(1).max(2).optional().describe("Two-digit zero-padded expiry month."),
  expiryYear: z.string().min(4).max(4).optional().describe("Four-digit expiry year."),
  holderName: z.string().min(1).max(50).optional().describe("Cardholder name as printed on the card."),
  issueNumber: z.string().min(1).max(2).optional().describe("Issue number for some UK debit cards."),
  number: z.string().min(4).max(19).optional().describe("Card number without separators."),
  startMonth: z.string().min(1).max(2).optional().describe("Start month for some UK debit cards."),
  startYear: z.string().min(4).max(4).optional().describe("Start year for some UK debit cards."),
});

const nameSchema = z.object({
  firstName: z.string().describe("The first name."),
  lastName: z.string().describe("The last name."),
});

const bankAccountSchema = z.object({
  bankAccountNumber: z.string().optional().describe("Bank account number without separators."),
  bankCity: z.string().optional().describe("The bank city."),
  bankLocationId: z.string().optional().describe("Location id of the bank."),
  bankName: z.string().optional().describe("The name of the bank."),
  bic: z.string().optional().describe("Business Identifier Code (SWIFT address)."),
  countryCode: z.string().optional().describe("ISO two-character country code of the bank."),
  iban: z.string().optional().describe("International Bank Account Number."),
  ownerName: z.string().optional().describe("Name of the bank account holder."),
  taxId: z.string().optional().describe("The bank account holder's tax ID."),
});

const tokenDetailsSchema = z.object({
  tokenData: z.record(z.string()).optional().describe("Free-form token data entries."),
  tokenDataType: z.string().optional().describe("The type of the token data."),
});

const recurringDetailSchema = z.object({
  additionalData: z.record(z.string()).optional().describe("Extra response data entries."),
  alias: z.string().optional().describe("The alias of the credit card number."),
  aliasType: z.string().optional().describe("The alias type of the credit card number."),
  bank: bankAccountSchema.optional().describe("A container for bank account data."),
  billingAddress: addressSchema.optional().describe("The billing address."),
  card: cardSchema.optional().describe("A container for card data."),
  contractTypes: z.array(z.string()).optional().describe("Types of recurring contracts."),
  creationDate: z.string().optional().describe("When the recurring details were created."),
  firstPspReference: z.string().optional().describe("PSP reference of the first recurring payment."),
  name: z.string().optional().describe("An optional descriptive name for this detail."),
  networkTxReference: z
    .string()
    .optional()
    .describe("Mastercard Trace ID or Visa Transaction ID for MIT traffic."),
  paymentMethodVariant: z.string().optional().describe("The type or sub-brand of the payment method."),
  recurringDetailReference: z.string().describe("The reference that uniquely identifies the detail."),
  shopperName: nameSchema.optional().describe("The name of the shopper."),
  socialSecurityNumber: z.string().optional().describe("A shopper's social security number."),
  tokenDetails: tokenDetailsSchema.optional().describe("Details about the stored token."),
  variant: z.string().describe("The payment method, e.g. 'visa' or 'mc'."),
});

const recurringSchema = z.object({
  contract: z
    .enum(["ONECLICK", "RECURRING", "PAYOUT"])
    .optional()
    .describe("The type of recurring contract to be used."),
  recurringDetailName: z.string().optional().describe("A descriptive name for this detail."),
  recurringExpiry: z
    .string()
    .optional()
    .describe("Date after which no further authorisations are performed."),
  recurringFrequency: z.string().optional().describe("Minimum number of days between authorisations."),
  tokenService: z
    .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
    .optional()
    .describe("The name of the token service."),
});

const permitRestrictionSchema = z.object({
  maxAmount: amountSchema.optional().describe("Total sum cap across all payments made with this permit."),
  singleTransactionLimit: amountSchema.optional().describe("Cap for any single payment using this permit."),
  singleUse: z.boolean().optional().describe("When true only a single payment may use this permit."),
});

const permitSchema = z.object({
  partnerId: z.string().optional().describe("Partner ID for permit-per-partner token sharing."),
  profileReference: z.string().optional().describe("Profile to apply when using shared permits."),
  restriction: permitRestrictionSchema.optional().describe("Permit level restriction overrides."),
  resultKey: z.string().optional().describe("Key linking permit requests to permit results."),
  validTillDate: z.string().optional().describe("Expiry date for this permit."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RecurringServiceClient;
}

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

/** Reusable Zod schemas mirroring the OpenAPI components, for consumers. */
export const MCP_SCHEMAS = {
  address: addressSchema,
  amount: amountSchema,
  bankAccount: bankAccountSchema,
  card: cardSchema,
  name: nameSchema,
  permit: permitSchema,
  permitRestriction: permitRestrictionSchema,
  recurring: recurringSchema,
  recurringDetail: recurringDetailSchema,
  tokenDetails: tokenDetailsSchema,
} as const;

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "createPermit",
    description:
      "Creates permits for a recurring contract, optionally with amount caps, single-use restriction or an expiry date.",
    method: "POST",
    path: "/createPermit",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      shopperReference: z.string().min(1).describe("The shopper reference, e.g. user or account ID."),
      recurringDetailReference: z
        .string()
        .min(1)
        .describe("The recurring contract the new permits will use."),
      permits: z.array(permitSchema).min(1).describe("The permits to create for this contract."),
    }),
    handler: (input, client) => client.createPermit(input as CreatePermitRequest),
  }),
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
    name: "disablePermit",
    description: "Disables a permit that was previously linked to a recurringDetailReference.",
    method: "POST",
    path: "/disablePermit",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      token: z.string().min(1).describe("The permit token to disable."),
    }),
    handler: (input, client) => client.disablePermit(input as DisablePermitRequest),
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
      recurring: recurringSchema.optional().describe("The type of recurring contract to retrieve."),
    }),
    handler: (input, client) => client.listRecurringDetails(input as RecurringDetailsRequest),
  }),
  defineTool({
    name: "notifyShopper",
    description:
      "Asks the issuer to inform the shopper about an upcoming recurring payment; used for local acquiring in India.",
    method: "POST",
    path: "/notifyShopper",
    inputSchema: z.object({
      amount: amountSchema.describe("The amount of the upcoming payment."),
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      shopperReference: z
        .string()
        .min(1)
        .describe("The reference that uniquely identifies the shopper."),
      reference: z.string().min(1).describe("Pre-debit notification reference sent by the merchant."),
      billingDate: z.string().optional().describe("Debit date of the subscription, in YYYY-MM-DD format."),
      billingSequenceNumber: z.string().optional().describe("Sequence of the debit."),
      displayedReference: z
        .string()
        .optional()
        .describe("Reference displayed to the shopper; maps to reference when missing."),
      recurringDetailReference: z.string().optional().describe("The token's recurring detail reference."),
      storedPaymentMethodId: z.string().optional().describe("The stored payment method identifier."),
    }),
    handler: (input, client) => client.notifyShopper(input as NotifyShopperRequest),
  }),
  defineTool({
    name: "scheduleAccountUpdater",
    description:
      "Schedules the Account Updater, either with card data or with a stored recurring detail reference plus shopper reference.",
    method: "POST",
    path: "/scheduleAccountUpdater",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("Account of the merchant."),
      reference: z.string().min(1).describe("A reference that merchants can apply for the call."),
      card: cardSchema.optional().describe("Card data; optional if the recurring references are provided."),
      selectedRecurringDetailReference: z
        .string()
        .optional()
        .describe("The selected detail recurring reference; optional if card is provided."),
      shopperReference: z
        .string()
        .optional()
        .describe("The shopper owning the recurring contract; optional if card is provided."),
      additionalData: z.record(z.string()).optional().describe("Extra data required for this request."),
    }),
    handler: (input, client) => client.scheduleAccountUpdater(input as ScheduleAccountUpdaterRequest),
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
