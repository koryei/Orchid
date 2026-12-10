/**
 * Semantic MCP server for the Adyen Capital (GrantService v3) API.
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  GrantServiceClient,
  type CapitalGrantInfo,
  type CapitalGrants,
  type CapitalGrant,
  type SDKConfig,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const counterpartySchema = z
  .object({
    accountHolderId: z.string().optional().describe("The identifier of the receiving account holder."),
    balanceAccountId: z.string().optional().describe("The identifier of the receiving balance account."),
    transferInstrumentId: z.string().optional().describe("The identifier of the receiving transfer instrument."),
  })
  .strict();

export const getGrantsInput = z
  .object({
    counterpartyAccountHolderId: z
      .string()
      .optional()
      .describe("The counterparty account holder id used to filter the returned grants."),
  })
  .strict();

export const postGrantsInput = z
  .object({
    counterparty: counterpartySchema
      .optional()
      .describe("The receiving party of the grant. Set an accountHolderId, balanceAccountId, or both."),
    grantAccountId: z.string().min(1).describe("The identifier of the grant account used for the grant."),
    grantOfferId: z.string().min(1).describe("The identifier of the selected grant offer."),
  })
  .strict();

export const getGrantByIdInput = z
  .object({
    id: z.string().min(1).describe("The unique identifier of the grant."),
  })
  .strict();

const capitalBalanceSchema = z
  .object({
    currency: z.string().describe("The currency of the balances."),
    fee: z.number().int().describe("Fee amount."),
    principal: z.number().int().describe("Principal amount."),
    total: z.number().int().describe("Total amount: principal plus fee."),
  })
  .strict();

const capitalGrantSchema = z
  .object({
    amount: amountSchema.optional(),
    balances: capitalBalanceSchema,
    counterparty: counterpartySchema.optional(),
    fee: z.object({ amount: amountSchema }).strict().optional(),
    grantAccountId: z.string(),
    grantOfferId: z.string(),
    id: z.string(),
    repayment: z
      .object({
        basisPoints: z.number().int(),
        term: z.object({ estimatedDays: z.number().int(), maximumDays: z.number().int().optional() }).strict().optional(),
        threshold: z.object({ amount: amountSchema }).strict().optional(),
      })
      .strict()
      .optional(),
    status: z.enum(["Pending", "Active", "Repaid"]),
  })
  .strict();

const capitalGrantsSchema = z.object({ grants: z.array(capitalGrantSchema) }).strict();

const restServiceErrorSchema = z
  .object({
    detail: z.string(),
    errorCode: z.string(),
    instance: z.string().optional(),
    invalidFields: z
      .array(z.object({ message: z.string(), name: z.string(), value: z.string() }).strict())
      .optional(),
    requestId: z.string().optional(),
    response: z
      .object({
        paths: z.array(z.object({ content: z.array(z.string()).optional() }).strict()).optional(),
        rootPath: z.object({ content: z.array(z.string()).optional() }).strict().optional(),
      })
      .strict()
      .optional(),
    status: z.number().int(),
    title: z.string(),
    type: z.string(),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly outputSchema: z.ZodType<unknown>;
  readonly errorSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new GrantServiceClient(config);
  return [
    {
      name: "getGrants",
      description: "Returns a list of grants with status and outstanding balances, optionally filtered by counterparty.",
      method: "GET",
      path: "/grants",
      inputSchema: getGrantsInput,
      outputSchema: capitalGrantsSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<CapitalGrants> => {
        const parsed = getGrantsInput.parse(input);
        return client.getGrants(
          parsed.counterpartyAccountHolderId !== undefined
            ? { counterpartyAccountHolderId: parsed.counterpartyAccountHolderId }
            : {}
        );
      },
    },
    {
      name: "postGrants",
      description: "Requests the payout of the selected grant offer for a grant account and counterparty.",
      method: "POST",
      path: "/grants",
      inputSchema: postGrantsInput,
      outputSchema: capitalGrantSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<CapitalGrant> => {
        const parsed = postGrantsInput.parse(input);
        const body: CapitalGrantInfo = {
          grantAccountId: parsed.grantAccountId,
          grantOfferId: parsed.grantOfferId,
          ...(parsed.counterparty ? { counterparty: parsed.counterparty } : {}),
        };
        return client.postGrants(body);
      },
    },
    {
      name: "getGrantById",
      description: "Returns the details of a grant reference identified by its unique identifier.",
      method: "GET",
      path: "/grants/{id}",
      inputSchema: getGrantByIdInput,
      outputSchema: capitalGrantSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<CapitalGrant> => {
        const parsed = getGrantByIdInput.parse(input);
        return client.getGrantById(parsed.id);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
