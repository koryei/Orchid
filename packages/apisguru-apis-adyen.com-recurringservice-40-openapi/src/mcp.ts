/**
 * Semantic MCP server for the Adyen Recurring API (v40).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecurringServiceClient,
  type CreatePermitRequest,
  type DisableRequest,
  type JsonObject,
  type NotifyShopperRequest,
  type RecurringDetailsRequest,
  type ScheduleAccountUpdaterRequest,
} from "./client";

const amountSchema = z.object({
  currency: z.string().min(3).max(3).describe("ISO three-character currency code, for example 'EUR'."),
  value: z.number().int().describe("Amount in minor units, for example 1000 for EUR 10.00."),
});

const addressSchema = z.object({
  street: z.string().max(3000).describe("The street name, without the house number."),
  houseNumberOrName: z.string().max(3000).describe("The house number or name."),
  city: z.string().max(3000).describe("The city name."),
  postalCode: z.string().describe("Postal code; up to five digits in the US."),
  country: z.string().min(2).max(2).describe("ISO two-character country code, for example 'NL'."),
  stateOrProvince: z
    .string()
    .optional()
    .describe("Two-character ISO 3166-2 state or province code; required for US and CA."),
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

const cardSchema = z.object({
  cvc: z.string().min(1).max(20).optional().describe("Card verification code, 1-20 characters."),
  expiryMonth: z.string().min(1).max(2).optional().describe("Two-digit expiry month, e.g. '03'."),
  expiryYear: z.string().min(4).max(4).optional().describe("Four-digit expiry year, e.g. '2030'."),
  holderName: z
    .string()
    .min(1)
    .max(50)
    .optional()
    .describe("Cardholder name as printed on the card."),
  issueNumber: z.string().min(1).max(2).optional(),
  number: z.string().min(4).max(19).optional().describe("Card number without separators."),
  startMonth: z.string().min(1).max(2).optional(),
  startYear: z.string().min(4).max(4).optional(),
});

const nameSchema = z.object({
  firstName: z.string().describe("The first name."),
  lastName: z.string().describe("The last name."),
});

const permitRestrictionSchema = z.object({
  maxAmount: amountSchema
    .optional()
    .describe("Cap on the total sum of all payments with this permit."),
  singleTransactionLimit: amountSchema
    .optional()
    .describe("Cap on the amount of any single payment with this permit."),
  singleUse: z.boolean().optional().describe("When true only a single payment may use this permit."),
});

const permitSchema = z.object({
  partnerId: z
    .string()
    .optional()
    .describe("Partner ID for the permit-per-partner token sharing model."),
  profileReference: z.string().optional().describe("Profile to apply for the shared permits model."),
  restriction: permitRestrictionSchema.optional(),
  resultKey: z.string().optional().describe("Key linking a permit request to its result."),
  validTillDate: z.string().optional().describe("Expiry date of this permit (ISO date-time)."),
});

const permitResultSchema = z.object({
  resultKey: z.string().optional(),
  token: z.string().optional().describe("Permit token used by the partner company to make payments."),
});

const tokenDetailsSchema = z.object({
  tokenData: z.record(z.string()).optional(),
  tokenDataType: z.string().optional(),
});

const recurringSchema = z.object({
  contract: z
    .enum(["ONECLICK", "RECURRING", "PAYOUT"])
    .optional()
    .describe("Type of recurring contract to retrieve."),
  recurringDetailName: z.string().optional().describe("A descriptive name for this detail."),
  recurringExpiry: z
    .string()
    .optional()
    .describe("Date after which no further authorisations occur."),
  recurringFrequency: z
    .string()
    .optional()
    .describe("Minimum number of days between authorisations."),
  tokenService: z
    .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
    .optional()
    .describe("The name of the token service."),
});

const recurringDetailSchema = z.object({
  additionalData: z.record(z.string()).optional(),
  alias: z.string().optional(),
  aliasType: z.string().optional(),
  bank: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: cardSchema.optional(),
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

const recurringDetailWrapperSchema = z.object({
  RecurringDetail: recurringDetailSchema.optional(),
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

/** Reusable Zod schemas for the types of this API, exported for consumers. */
export const MCP_SCHEMAS = {
  address: addressSchema,
  amount: amountSchema,
  bankAccount: bankAccountSchema,
  card: cardSchema,
  name: nameSchema,
  permit: permitSchema,
  permitRestriction: permitRestrictionSchema,
  permitResult: permitResultSchema,
  recurring: recurringSchema,
  recurringDetail: recurringDetailSchema,
  recurringDetailWrapper: recurringDetailWrapperSchema,
  tokenDetails: tokenDetailsSchema,
} as const;

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "createPermit",
    description:
      "Create permits for a recurring contract, including support for defining restrictions such as single-use or amount caps.",
    method: "POST",
    path: "/createPermit",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      shopperReference: z
        .string()
        .min(1)
        .describe("The shopper's reference that uniquely identifies this shopper."),
      recurringDetailReference: z
        .string()
        .min(1)
        .describe("The recurring contract the new permits will use."),
      permits: z.array(permitSchema).describe("The permits to create for this recurring contract."),
    }),
    handler: (input, client) => client.createPermit(input as CreatePermitRequest),
  }),
  defineTool({
    name: "listRecurringDetails",
    description:
      "Lists the stored payment details for a shopper so the recurring detail ID can be reused with a regular authorisation request.",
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
        .describe("Container for the type of recurring contract to retrieve."),
    }),
    handler: (input, client) => client.listRecurringDetails(input as RecurringDetailsRequest),
  }),
  defineTool({
    name: "disable",
    description:
      "Disable stored payment details so a shopper is no longer charged with this recurring detail ID.",
    method: "POST",
    path: "/disable",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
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
    name: "scheduleAccountUpdater",
    description:
      "Schedule the Account Updater run for a card, or for a shopper reference together with a selected recurring detail reference.",
    method: "POST",
    path: "/scheduleAccountUpdater",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("Account of the merchant."),
      reference: z.string().min(1).describe("A reference the merchant applies to the call."),
      card: cardSchema
        .optional()
        .describe(
          "Card data; optional if shopperReference and selectedRecurringDetailReference are provided."
        ),
      shopperReference: z
        .string()
        .optional()
        .describe("Shopper that owns the recurring contract; optional if card is provided."),
      selectedRecurringDetailReference: z
        .string()
        .optional()
        .describe("Selected recurring detail reference; optional if card is provided."),
      additionalData: z
        .record(z.string())
        .optional()
        .describe("Additional data required for a particular request."),
    }),
    handler: (input, client) =>
      client.scheduleAccountUpdater(input as ScheduleAccountUpdaterRequest),
  }),
  defineTool({
    name: "notifyShopper",
    description:
      "Ask the issuer to inform the shopper about the upcoming recurring payment; used for local acquiring in India.",
    method: "POST",
    path: "/notifyShopper",
    inputSchema: z.object({
      merchantAccount: z.string().min(1).describe("The merchant account identifier."),
      shopperReference: z
        .string()
        .min(1)
        .describe("Shopper ID, identical to the one used in the initial payment."),
      amount: amountSchema.describe("The amount of the upcoming payment."),
      reference: z.string().min(1).describe("Pre-debit notification reference sent by the merchant."),
      billingDate: z.string().optional().describe("Debit date in YYYY-MM-DD format."),
      billingSequenceNumber: z
        .string()
        .optional()
        .describe("Sequence of the debit, depending on frequency and billing attempts rule."),
      displayedReference: z
        .string()
        .optional()
        .describe("Pre-debit notification reference displayed to the shopper."),
      recurringDetailReference: z
        .string()
        .optional()
        .describe("The stored recurring detail token."),
      storedPaymentMethodId: z.string().optional().describe("The stored payment method ID."),
    }),
    handler: (input, client) => client.notifyShopper(input as NotifyShopperRequest),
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
