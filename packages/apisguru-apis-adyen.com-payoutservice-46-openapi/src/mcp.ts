/**
 * Semantic MCP server for the Adyen Payout API (v46).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PayoutServiceClient,
  type JsonObject,
  type ModifyRequest,
  type PayoutRequest,
  type StoreDetailAndSubmitRequest,
  type StoreDetailRequest,
  type SubmitRequest,
} from "./client";

const amountSchema = z.object({
  currency: z
    .string()
    .length(3)
    .describe("Three-character ISO-4217 currency code, for example EUR."),
  value: z.number().int().describe("Amount in minor units, for example 1000 for EUR 10.00."),
});

const addressSchema = z.object({
  street: z.string().min(1).describe("Street name, without the house number."),
  houseNumberOrName: z.string().min(1).describe("House number or name."),
  city: z.string().min(1).describe("City name."),
  postalCode: z.string().min(1).describe("Postal code."),
  country: z.string().length(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
  stateOrProvince: z.string().optional().describe("State or province code (ISO 3166-2)."),
});

const nameSchema = z.object({
  firstName: z.string().min(1).describe("First name."),
  lastName: z.string().min(1).describe("Last name."),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]).describe("Gender of the person."),
  infix: z.string().optional().describe("Name infix, for example 'van der'."),
});

const cardSchema = z.object({
  number: z.string().min(4).max(19).describe("Card number without separators."),
  expiryMonth: z.string().min(1).max(2).describe("Two-digit card expiry month."),
  expiryYear: z.string().length(4).describe("Four-digit card expiry year."),
  holderName: z.string().min(1).max(50).describe("Cardholder name as printed on the card."),
  cvc: z.string().min(1).max(20).optional().describe("Card verification code."),
  issueNumber: z.string().optional().describe("Issue number for UK debit cards."),
  startMonth: z.string().optional().describe("Start month for UK debit cards."),
  startYear: z.string().optional().describe("Start year for UK debit cards."),
});

const bankAccountSchema = z.object({
  bankAccountNumber: z.string().optional().describe("Bank account number without separators."),
  bankCity: z.string().optional().describe("City of the bank."),
  bankLocationId: z.string().optional().describe("Location id of the bank."),
  bankName: z.string().optional().describe("Name of the bank."),
  bic: z.string().optional().describe("Business Identifier Code (SWIFT address)."),
  countryCode: z.string().optional().describe("Two-character ISO country code of the bank."),
  iban: z.string().optional().describe("International Bank Account Number."),
  ownerName: z.string().optional().describe("Name of the bank account holder."),
  taxId: z.string().optional().describe("Tax ID of the bank account holder."),
});

const recurringSchema = z.object({
  contract: z
    .enum(["ONECLICK", "RECURRING", "PAYOUT"])
    .optional()
    .describe("Type of recurring contract. Must be PAYOUT for payout flows."),
  recurringDetailName: z.string().optional().describe("Descriptive name for this detail."),
  recurringExpiry: z.string().optional().describe("Date after which no authorisation is performed."),
  recurringFrequency: z.string().optional().describe("Minimum number of days between authorisations."),
  tokenService: z
    .enum(["VISATOKENSERVICE", "MCTOKENSERVICE"])
    .optional()
    .describe("Name of the token service."),
});

const splitSchema = z.object({
  amount: z.object({
    value: z.number().int().describe("Payable amount in minor units."),
    currency: z.string().length(3).optional().describe("Three-character ISO currency code."),
  }),
  type: z
    .enum([
      "BalanceAccount",
      "Commission",
      "Default",
      "MarketPlace",
      "PaymentFee",
      "VAT",
      "Verification",
    ])
    .describe("Type of the split."),
  account: z.string().optional().describe("Account to which the split applies."),
  description: z.string().optional().describe("Description of the split."),
  reference: z.string().optional().describe("Reference linking other operations to this split."),
});

const additionalDataSchema = z
  .record(z.string())
  .describe("Industry-specific key/value pairs, for example airline or lodging data.");

const browserInfoSchema = z.object({
  acceptHeader: z.string().min(10).max(50).describe("Accept header of the shopper's browser."),
  colorDepth: z.number().int().describe("Screen color depth in bits per pixel."),
  javaEnabled: z.boolean().describe("Whether the browser can execute Java."),
  language: z.string().min(1).describe("Browser language as an IETF BCP 47 tag."),
  screenHeight: z.number().int().describe("Screen height in pixels."),
  screenWidth: z.number().int().describe("Screen width in pixels."),
  timeZoneOffset: z.number().int().describe("UTC offset of the browser in minutes."),
  userAgent: z.string().min(10).max(50).describe("User agent of the shopper's browser."),
  javaScriptEnabled: z.boolean().optional().describe("Whether the browser can execute JavaScript."),
});

const fundSourceSchema = z.object({
  additionalData: z.record(z.string()).optional().describe("Additional industry-specific data."),
  billingAddress: addressSchema.optional().describe("Address where to send the invoice."),
  card: cardSchema.optional().describe("Card funding the payout."),
  shopperEmail: z.string().optional().describe("Email address of the person."),
  shopperName: nameSchema.optional().describe("Name of the person."),
  telephoneNumber: z.string().optional().describe("Telephone number of the person."),
});

const accountInfoSchema = z.object({
  accountAgeIndicator: z
    .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
    .optional()
    .describe("Length of time since the shopper account was created."),
  accountChangeDate: z.string().optional().describe("Date the shopper account was last changed."),
  accountChangeIndicator: z
    .enum(["thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
    .optional()
    .describe("Length of time since the shopper account was last updated."),
  accountCreationDate: z.string().optional().describe("Date the shopper account was created."),
  addCardAttemptsDay: z.number().int().optional().describe("Card add attempts in the last day."),
  deliveryAddressUsageDate: z.string().optional().describe("Date the delivery address was first used."),
  deliveryAddressUsageIndicator: z
    .enum(["thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
    .optional()
    .describe("Length of time since the delivery address was first used."),
  homePhone: z.string().optional().describe("Home phone number including country code."),
  mobilePhone: z.string().optional().describe("Mobile phone number including country code."),
  passwordChangeDate: z.string().optional().describe("Date the shopper last changed their password."),
  passwordChangeIndicator: z
    .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
    .optional()
    .describe("Length of time since the shopper changed their password."),
  pastTransactionsDay: z.number().int().optional().describe("Transactions in the past 24 hours."),
  pastTransactionsYear: z.number().int().optional().describe("Transactions in the past year."),
  paymentAccountAge: z.string().optional().describe("Date the payment method was added."),
  paymentAccountIndicator: z
    .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
    .optional()
    .describe("Length of time since the payment method was added."),
  purchasesLast6Months: z.number().int().optional().describe("Successful purchases in six months."),
  suspiciousActivity: z.boolean().optional().describe("Whether suspicious activity was recorded."),
  workPhone: z.string().optional().describe("Work phone number including country code."),
});

const modifyRequestSchema = z.object({
  merchantAccount: z.string().min(1).describe("Merchant account processing the transaction."),
  originalReference: z
    .string()
    .min(1)
    .describe("The pspReference received in the /submitThirdParty response."),
  additionalData: z
    .record(z.string())
    .optional()
    .describe("Additional data required for a particular payout request."),
});

const payoutRequestSchema = z.object({
  merchantAccount: z.string().min(1).describe("Merchant account processing the transaction."),
  reference: z
    .string()
    .min(1)
    .max(80)
    .describe("Unique reference used in all communication about this payment."),
  amount: amountSchema.describe("Amount of the payout in minor units."),
  accountInfo: accountInfoSchema.optional().describe("Shopper account information for 3D Secure 2."),
  additionalAmount: amountSchema.optional().describe("Amount used for BIN or card verification."),
  additionalData: additionalDataSchema.optional(),
  bankAccount: bankAccountSchema.optional().describe("Bank account from which the payment is made."),
  billingAddress: addressSchema.optional().describe("Address where to send the invoice."),
  browserInfo: browserInfoSchema.optional().describe("Shopper's browser information."),
  captureDelayHours: z.number().int().optional().describe("Delay between authorisation and capture."),
  card: cardSchema.optional().describe("Card used to fund the payout."),
  dateOfBirth: z.string().optional().describe("Shopper's date of birth (YYYY-MM-DD)."),
  deliveryAddress: addressSchema.optional().describe("Address where goods should be delivered."),
  deliveryDate: z.string().optional().describe("ISO 8601 date and time of delivery."),
  deviceFingerprint: z.string().optional().describe("Shopper's device fingerprint."),
  entityType: z
    .enum(["NaturalPerson", "CompanyName"])
    .optional()
    .describe("Type of entity the payment is processed for."),
  fraudOffset: z.number().int().optional().describe("Value added to the normal fraud score."),
  fundSource: fundSourceSchema.optional().describe("Person or entity funding the money."),
  installments: z
    .object({ value: z.number().int().positive().describe("Number of installments.") })
    .optional()
    .describe("Installment settings."),
  mcc: z.string().optional().describe("Merchant category code (four digits)."),
  merchantOrderReference: z
    .string()
    .optional()
    .describe("Reference linking multiple transactions for reporting."),
  metadata: z
    .record(z.string())
    .optional()
    .describe("Up to 20 key/value pairs attached to the request."),
  nationality: z.string().length(2).optional().describe("Two-character country code."),
  orderReference: z.string().optional().describe("pspReference of the first partial payment."),
  recurring: recurringSchema.optional().describe("Recurring settings for the payment."),
  recurringProcessingModel: z
    .enum(["CardOnFile", "Subscription", "UnscheduledCardOnFile"])
    .optional()
    .describe("Defines the recurring payment type."),
  selectedBrand: z.string().optional().describe("Brand used to process the transaction."),
  selectedRecurringDetailReference: z
    .string()
    .optional()
    .describe("Recurring detail to use, or LATEST."),
  sessionId: z.string().optional().describe("Session ID identifying a payment session."),
  shopperEmail: z.string().optional().describe("Shopper's email address."),
  shopperIP: z.string().optional().describe("Shopper's IP address."),
  shopperInteraction: z
    .enum(["Ecommerce", "ContAuth", "Moto", "POS"])
    .optional()
    .describe("Sales channel through which the shopper details are given."),
  shopperLocale: z.string().optional().describe("Language and country code combination."),
  shopperName: nameSchema.optional().describe("Shopper's full name and gender."),
  shopperReference: z.string().optional().describe("Unique shopper identifier."),
  shopperStatement: z.string().optional().describe("Text shown on the shopper's bank statement."),
  socialSecurityNumber: z.string().optional().describe("Shopper's social security number."),
  splits: z.array(splitSchema).optional().describe("How the payment is split between accounts."),
  store: z.string().min(1).max(16).optional().describe("Physical store for this payment."),
  telephoneNumber: z.string().optional().describe("Shopper's telephone number."),
  totalsGroup: z.string().min(1).max(16).optional().describe("Reference used to aggregate totals."),
  trustedShopper: z.boolean().optional().describe("Route the payment to a trusted MID."),
});

const storeDetailRequestSchema = z.object({
  merchantAccount: z.string().min(1).describe("Merchant account processing the transaction."),
  shopperEmail: z.string().min(1).describe("Shopper's email address."),
  shopperReference: z.string().min(1).describe("Shopper's reference for the transaction."),
  recurring: recurringSchema.describe("Recurring contract to retrieve; contract must be PAYOUT."),
  dateOfBirth: z.string().min(1).describe("Date of birth (YYYY-MM-DD)."),
  nationality: z.string().length(2).describe("Two-character ISO country code."),
  entityType: z.enum(["NaturalPerson", "Company"]).describe("Entity type of the payout."),
  additionalData: additionalDataSchema.optional(),
  bank: bankAccountSchema.optional().describe("Bank account data; mandatory if card is absent."),
  billingAddress: addressSchema.optional().describe("Billing address."),
  card: cardSchema.optional().describe("Card data; mandatory if bank is absent."),
  fraudOffset: z.number().int().optional().describe("Value added to the normal fraud score."),
  selectedBrand: z.string().optional().describe("Brand to make the payout to."),
  shopperName: nameSchema.optional().describe("Shopper's name."),
  socialSecurityNumber: z.string().optional().describe("Shopper's social security number."),
});

const storeDetailAndSubmitRequestSchema = storeDetailRequestSchema.extend({
  reference: z.string().min(1).describe("Merchant reference for this payout."),
  amount: amountSchema.describe("Amount of the payout."),
  shopperStatement: z.string().optional().describe("Description shown on the bank statement."),
});

const submitRequestSchema = z.object({
  merchantAccount: z.string().min(1).describe("Merchant account processing the request."),
  reference: z.string().min(1).describe("Merchant reference for this payout."),
  amount: amountSchema.describe("Amount of the payout."),
  shopperEmail: z.string().min(1).describe("Shopper's email address."),
  shopperReference: z.string().min(1).describe("Shopper's reference for the payout."),
  recurring: recurringSchema.describe("Recurring contract; contract must be PAYOUT."),
  selectedRecurringDetailReference: z
    .string()
    .min(1)
    .describe("Recurring detail to use, or LATEST."),
  additionalData: additionalDataSchema.optional(),
  dateOfBirth: z.string().optional().describe("Date of birth (YYYY-MM-DD)."),
  entityType: z.enum(["NaturalPerson", "Company"]).optional().describe("Entity type of the payout."),
  fraudOffset: z.number().int().optional().describe("Value added to the normal fraud score."),
  nationality: z.string().optional().describe("Two-character ISO country code."),
  shopperName: nameSchema.optional().describe("Shopper's name."),
  shopperStatement: z.string().optional().describe("Description shown on the bank statement."),
  socialSecurityNumber: z.string().optional().describe("Shopper's social security number."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PayoutServiceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PayoutServiceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PayoutServiceClient) => Promise<unknown>;
}

let sharedClient: PayoutServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PayoutServiceClient {
  if (sharedClient === null) {
    sharedClient = new PayoutServiceClient();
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
    handler: (input: unknown, client?: PayoutServiceClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "confirmThirdParty",
    description:
      "Confirms a previously submitted payout. To cancel a payout, use the declineThirdParty endpoint.",
    method: "POST",
    path: "/confirmThirdParty",
    inputSchema: modifyRequestSchema,
    handler: (input, client) => client.confirmThirdParty(input as ModifyRequest),
  }),
  defineTool({
    name: "declineThirdParty",
    description:
      "Cancels a previously submitted payout. To confirm and send a payout, use the confirmThirdParty endpoint.",
    method: "POST",
    path: "/declineThirdParty",
    inputSchema: modifyRequestSchema,
    handler: (input, client) => client.declineThirdParty(input as ModifyRequest),
  }),
  defineTool({
    name: "payout",
    description:
      "Pays out to your customers, making funds available on the cardholder's bank account within 30 minutes where the issuer supports instant card payouts.",
    method: "POST",
    path: "/payout",
    inputSchema: payoutRequestSchema,
    handler: (input, client) => client.payout(input as PayoutRequest),
  }),
  defineTool({
    name: "storeDetail",
    description:
      "Stores payment details under the PAYOUT recurring contract so they can be used later by submitThirdParty.",
    method: "POST",
    path: "/storeDetail",
    inputSchema: storeDetailRequestSchema,
    handler: (input, client) => client.storeDetail(input as StoreDetailRequest),
  }),
  defineTool({
    name: "storeDetailAndSubmitThirdParty",
    description:
      "Submits a payout and stores its details for subsequent payouts. The payout must be confirmed or declined afterwards.",
    method: "POST",
    path: "/storeDetailAndSubmitThirdParty",
    inputSchema: storeDetailAndSubmitRequestSchema,
    handler: (input, client) =>
      client.storeDetailAndSubmitThirdParty(input as StoreDetailAndSubmitRequest),
  }),
  defineTool({
    name: "submitThirdParty",
    description:
      "Submits a payout using previously stored payment details. The payout must be confirmed or declined afterwards.",
    method: "POST",
    path: "/submitThirdParty",
    inputSchema: submitRequestSchema,
    handler: (input, client) => client.submitThirdParty(input as SubmitRequest),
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
  client?: PayoutServiceClient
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
