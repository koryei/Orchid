/**
 * Semantic MCP server for the Adyen Payout API (v49).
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
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const addressSchema = z.object({
  city: z.string().optional(),
  country: z.string().optional(),
  houseNumberOrName: z.string().optional(),
  postalCode: z.string().optional(),
  stateOrProvince: z.string().optional(),
  street: z.string().optional(),
});

const nameSchema = z.object({
  firstName: z.string().optional(),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]).optional(),
  infix: z.string().optional(),
  lastName: z.string().optional(),
});

const cardSchema = z.object({
  cvc: z.string().min(1).max(20).optional(),
  expiryMonth: z.string().min(1).max(2).optional(),
  expiryYear: z.string().length(4).optional(),
  holderName: z.string().min(1).max(50).optional(),
  issueNumber: z.string().max(2).optional(),
  number: z.string().min(4).max(19).optional(),
  startMonth: z.string().max(2).optional(),
  startYear: z.string().length(4).optional(),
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
  tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE"]).optional(),
});

const additionalDataSchema = z
  .record(z.string())
  .describe("Industry-specific key/value pairs forwarded to Adyen.");

const modifySchema = z.object({
  additionalData: additionalDataSchema.optional(),
  merchantAccount: z.string().min(1).describe("Merchant account processing the request."),
  originalReference: z.string().min(1).describe("PSP reference from the /submitThirdParty response."),
});

const payoutSchema = z.object({
  additionalData: additionalDataSchema.optional(),
  amount: amountSchema,
  bankAccount: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: cardSchema.optional(),
  dateOfBirth: z.string().optional(),
  entityType: z.enum(["NaturalPerson", "CompanyName"]).optional(),
  fraudOffset: z.number().int().optional(),
  merchantAccount: z.string().min(1),
  nationality: z.string().max(2).optional(),
  recurring: recurringSchema.optional(),
  reference: z.string().min(1),
  selectedRecurringDetailReference: z.string().optional(),
  shopperEmail: z.string().optional(),
  shopperName: nameSchema.optional(),
  shopperReference: z.string().optional(),
  shopperStatement: z.string().optional(),
  socialSecurityNumber: z.string().optional(),
  telephoneNumber: z.string().optional(),
});

const storeDetailSchema = z.object({
  additionalData: additionalDataSchema.optional(),
  bank: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: cardSchema.optional(),
  dateOfBirth: z.string().optional(),
  entityType: z.enum(["NaturalPerson", "Company"]).optional(),
  fraudOffset: z.number().int().optional(),
  merchantAccount: z.string().min(1),
  nationality: z.string().max(2).optional(),
  recurring: recurringSchema,
  selectedBrand: z.string().optional(),
  shopperEmail: z.string().min(1),
  shopperName: nameSchema.optional(),
  shopperReference: z.string().min(1),
  socialSecurityNumber: z.string().optional(),
});

const storeDetailAndSubmitSchema = z.object({
  additionalData: additionalDataSchema.optional(),
  amount: amountSchema,
  bank: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: cardSchema.optional(),
  dateOfBirth: z.string().min(1),
  entityType: z.enum(["NaturalPerson", "Company"]),
  fraudOffset: z.number().int().optional(),
  merchantAccount: z.string().min(1),
  nationality: z.string().min(2).max(2),
  recurring: recurringSchema,
  reference: z.string().min(1),
  selectedBrand: z.string().optional(),
  shopperEmail: z.string().min(1),
  shopperName: nameSchema.optional(),
  shopperReference: z.string().min(1),
  shopperStatement: z.string().optional(),
  socialSecurityNumber: z.string().optional(),
});

const submitSchema = z.object({
  additionalData: additionalDataSchema.optional(),
  amount: amountSchema,
  dateOfBirth: z.string().optional(),
  entityType: z.enum(["NaturalPerson", "Company"]).optional(),
  fraudOffset: z.number().int().optional(),
  merchantAccount: z.string().min(1),
  nationality: z.string().optional(),
  recurring: recurringSchema,
  reference: z.string().min(1),
  selectedRecurringDetailReference: z.string().min(1),
  shopperEmail: z.string().min(1),
  shopperName: nameSchema.optional(),
  shopperReference: z.string().min(1),
  shopperStatement: z.string().optional(),
  socialSecurityNumber: z.string().optional(),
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
  readonly handler: (
    input: z.infer<S>,
    client: PayoutServiceClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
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
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "confirmThirdParty",
    description: "Confirms a previously submitted payout so that it is sent for processing.",
    method: "POST",
    path: "/confirmThirdParty",
    inputSchema: modifySchema,
    handler: (input, client) => client.confirmThirdParty(input as ModifyRequest),
  }),
  defineTool({
    name: "declineThirdParty",
    description: "Cancels a previously submitted payout instead of confirming it.",
    method: "POST",
    path: "/declineThirdParty",
    inputSchema: modifySchema,
    handler: (input, client) => client.declineThirdParty(input as ModifyRequest),
  }),
  defineTool({
    name: "payout",
    description: "Pays out funds directly to a card or bank account with an instant payout.",
    method: "POST",
    path: "/payout",
    inputSchema: payoutSchema,
    handler: (input, client) => client.payout(input as PayoutRequest),
  }),
  defineTool({
    name: "storeDetail",
    description: "Stores payment details under the PAYOUT recurring contract for later payouts.",
    method: "POST",
    path: "/storeDetail",
    inputSchema: storeDetailSchema,
    handler: (input, client) => client.storeDetail(input as StoreDetailRequest),
  }),
  defineTool({
    name: "storeDetailAndSubmitThirdParty",
    description: "Submits a payout and stores its payment details for subsequent payouts.",
    method: "POST",
    path: "/storeDetailAndSubmitThirdParty",
    inputSchema: storeDetailAndSubmitSchema,
    handler: (input, client) =>
      client.storeDetailAndSubmitThirdParty(input as StoreDetailAndSubmitRequest),
  }),
  defineTool({
    name: "submitThirdParty",
    description: "Submits a payout using payment details stored by /storeDetail.",
    method: "POST",
    path: "/submitThirdParty",
    inputSchema: submitSchema,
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
