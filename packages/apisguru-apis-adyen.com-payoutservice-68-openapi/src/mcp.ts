/**
 * Semantic MCP server for the Adyen Payout API (v68).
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

const additionalDataSchema = z.record(z.string()).describe("Additional key-value data for the request.");

const amountSchema = z.object({
  currency: z.string().min(3).max(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const addressSchema = z.object({
  street: z.string().max(3000),
  houseNumberOrName: z.string().max(3000),
  city: z.string().max(3000),
  postalCode: z.string(),
  country: z.string().min(2).max(2),
  stateOrProvince: z.string().optional(),
});

const nameSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
});

const cardSchema = z.object({
  number: z.string().min(4).max(19).optional(),
  holderName: z.string().min(1).max(50).optional(),
  expiryMonth: z.string().min(1).max(2).optional(),
  expiryYear: z.string().min(4).max(4).optional(),
  cvc: z.string().min(1).max(20).optional(),
  issueNumber: z.string().min(1).max(2).optional(),
  startMonth: z.string().min(1).max(2).optional(),
  startYear: z.string().min(4).max(4).optional(),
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

const recurringSchema = z.object({
  contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
  recurringDetailName: z.string().optional(),
  recurringExpiry: z.string().optional(),
  recurringFrequency: z.string().optional(),
  tokenService: z
    .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
    .optional(),
});

const fundSourceSchema = z.object({
  additionalData: additionalDataSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: cardSchema.optional(),
  shopperEmail: z.string().optional(),
  shopperName: nameSchema.optional(),
  telephoneNumber: z.string().optional(),
});

const entityTypeSchema = z.enum(["NaturalPerson", "Company"]);

const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Date of birth in ISO-8601 (YYYY-MM-DD).");

const merchantFieldsSchema = {
  merchantAccount: z.string().min(1).describe("The merchant account identifier."),
  additionalData: additionalDataSchema.optional(),
};

const storedDetailFieldsSchema = {
  ...merchantFieldsSchema,
  shopperEmail: z.string().min(1),
  shopperReference: z.string().min(1),
  recurring: recurringSchema,
  dateOfBirth: dateOfBirthSchema,
  nationality: z.string().min(2).max(2),
  entityType: entityTypeSchema,
  bank: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: cardSchema.optional(),
  fraudOffset: z.number().int().optional(),
  selectedBrand: z.string().optional(),
  shopperName: nameSchema.optional(),
  socialSecurityNumber: z.string().optional(),
  telephoneNumber: z.string().optional(),
};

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
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "confirmThirdParty",
    description: "Confirms a previously submitted payout. To cancel a payout, use declineThirdParty.",
    method: "POST",
    path: "/confirmThirdParty",
    inputSchema: z.object({
      ...merchantFieldsSchema,
      originalReference: z.string().min(1).describe("The PSP reference from the submitThirdParty response."),
    }),
    handler: (input, client) => client.confirmThirdParty(input as ModifyRequest),
  }),
  defineTool({
    name: "declineThirdParty",
    description: "Cancels a previously submitted payout. To confirm and send a payout, use confirmThirdParty.",
    method: "POST",
    path: "/declineThirdParty",
    inputSchema: z.object({
      ...merchantFieldsSchema,
      originalReference: z.string().min(1).describe("The PSP reference from the submitThirdParty response."),
    }),
    handler: (input, client) => client.declineThirdParty(input as ModifyRequest),
  }),
  defineTool({
    name: "payout",
    description: "Makes an instant card payout to a customer, with funds available within 30 minutes.",
    method: "POST",
    path: "/payout",
    inputSchema: z.object({
      ...merchantFieldsSchema,
      reference: z.string().min(1).max(80).describe("Unique reference identifying the payment."),
      amount: amountSchema,
      billingAddress: addressSchema.optional(),
      card: cardSchema.optional(),
      fraudOffset: z.number().int().optional(),
      fundSource: fundSourceSchema.optional(),
      recurring: recurringSchema.optional(),
      selectedRecurringDetailReference: z.string().optional(),
      shopperEmail: z.string().optional(),
      shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
      shopperName: nameSchema.optional(),
      shopperReference: z.string().optional(),
      telephoneNumber: z.string().optional(),
    }),
    handler: (input, client) => client.payout(input as PayoutRequest),
  }),
  defineTool({
    name: "storeDetail",
    description: "Stores payment details under the PAYOUT recurring contract for later payouts.",
    method: "POST",
    path: "/storeDetail",
    inputSchema: z.object(storedDetailFieldsSchema),
    handler: (input, client) => client.storeDetail(input as StoreDetailRequest),
  }),
  defineTool({
    name: "storeDetailAndSubmitThirdParty",
    description: "Submits a payout and stores its details for subsequent payouts.",
    method: "POST",
    path: "/storeDetailAndSubmitThirdParty",
    inputSchema: z.object({
      ...storedDetailFieldsSchema,
      reference: z.string().min(1),
      amount: amountSchema,
      shopperStatement: z.string().optional(),
    }),
    handler: (input, client) =>
      client.storeDetailAndSubmitThirdParty(input as StoreDetailAndSubmitRequest),
  }),
  defineTool({
    name: "submitThirdParty",
    description: "Submits a payout using previously stored payment details from storeDetail.",
    method: "POST",
    path: "/submitThirdParty",
    inputSchema: z.object({
      ...merchantFieldsSchema,
      reference: z.string().min(1),
      amount: amountSchema,
      shopperEmail: z.string().min(1),
      shopperReference: z.string().min(1),
      recurring: recurringSchema,
      selectedRecurringDetailReference: z
        .string()
        .min(1)
        .describe("The recurring detail reference to use, or LATEST for the most recent one."),
      dateOfBirth: dateOfBirthSchema.optional(),
      entityType: entityTypeSchema.optional(),
      fraudOffset: z.number().int().optional(),
      nationality: z.string().optional(),
      shopperName: nameSchema.optional(),
      shopperStatement: z.string().optional(),
      socialSecurityNumber: z.string().optional(),
    }),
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
