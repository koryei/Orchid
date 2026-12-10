/**
 * Semantic MCP server for the Adyen Recurring API (v18).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecurringServiceClient,
  type DisableRequest,
  type JsonObject,
  type RecurringDetailsRequest,
} from "./client";

const addressSchema = z.object({
  street: z.string().describe("The street name, without the house number."),
  houseNumberOrName: z.string().describe("The house number or name."),
  city: z.string().describe("The city name."),
  country: z.string().min(2).max(2).describe("ISO two-character country code, for example 'NL'."),
  postalCode: z.string().optional(),
  stateOrProvince: z.string().optional(),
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
  number: z.string().optional().describe("Only the last four digits are returned."),
  expiryMonth: z.string().optional(),
  expiryYear: z.string().optional(),
  holderName: z.string().optional(),
  billingAddress: addressSchema.optional(),
  cvc: z.string().optional(),
  issueNumber: z.string().optional(),
  startMonth: z.string().optional(),
  startYear: z.string().optional(),
});

const elvSchema = z.object({
  accountHolderName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankLocation: z.string().optional(),
  bankLocationId: z.string().optional(),
  bankName: z.string().optional(),
});

const nameSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]),
  infix: z.string().max(20).optional(),
});

const tokenDetailsSchema = z.object({
  tokenData: z.record(z.string()).optional(),
  tokenDataType: z.string().optional(),
});

const recurringDetailSchema = z.object({
  acquirer: z.string().optional(),
  acquirerAccount: z.string().optional(),
  additionalData: z.record(z.string()).optional(),
  alias: z.string().optional(),
  aliasType: z.string().optional(),
  bank: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  card: storedCardSchema.optional(),
  contractTypes: z.array(z.string()).optional(),
  creationDate: z.string().optional(),
  elv: elvSchema.optional(),
  firstPspReference: z.string().optional(),
  name: z.string().optional(),
  paymentMethodVariant: z.string().optional(),
  recurringDetailReference: z.string().optional(),
  shopperName: nameSchema.optional(),
  socialSecurityNumber: z.string().optional(),
  tokenDetails: tokenDetailsSchema.optional(),
  variant: z.string().optional(),
});

const recurringSchema = z.object({
  contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
  recurringDetailName: z.string().optional(),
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

/** Output shape of {@link MCP_TOOLS} entries, useful to consumers. */
export const MCP_SCHEMAS = {
  address: addressSchema,
  bankAccount: bankAccountSchema,
  storedCard: storedCardSchema,
  elv: elvSchema,
  name: nameSchema,
  recurringDetail: recurringDetailSchema,
  recurring: recurringSchema,
  tokenDetails: tokenDetailsSchema,
} as const;

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 */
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
      recurring: recurringSchema.optional(),
    }),
    handler: (input, client) =>
      client.listRecurringDetails(input as RecurringDetailsRequest),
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
