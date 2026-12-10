import { z } from "zod";
import {
  OpenBankingClient,
  type Atm,
  type Branch,
  type ClientOptions,
  type CommercialCreditCard,
  type CurrentAccount,
  type HeadResult,
  type OpenBankingResponse,
  type SmeLoan,
} from "./client.js";

export const ConditionalRequestInput = z
  .object({
    ifModifiedSince: z
      .string()
      .min(1)
      .optional()
      .describe("Used for conditional request, to retrieve data only if modified since a given date."),
    ifNoneMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Used for conditional request, to retrieve data only if the given Etag value does not match."),
  })
  .strict();

export type ConditionalRequestInput = z.infer<typeof ConditionalRequestInput>;

export type McpToolResult =
  | OpenBankingResponse<Atm>
  | OpenBankingResponse<Branch>
  | OpenBankingResponse<CurrentAccount>
  | OpenBankingResponse<CommercialCreditCard>
  | OpenBankingResponse<SmeLoan>
  | HeadResult;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ConditionalRequestInput>;
  readonly handler: (input: ConditionalRequestInput) => Promise<McpToolResult>;
}

interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  invoke: (client: OpenBankingClient, input: ConditionalRequestInput) => Promise<McpToolResult>;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "get_atms",
    description: "Gets a list of all ATM objects, including location, services and currency dispensed.",
    method: "GET",
    path: "/atms",
    operationId: "getAtms",
    invoke: (client, input) => client.getAtms(input),
  },
  {
    name: "head_atms",
    description: "Gets header information on the current set of ATM data.",
    method: "HEAD",
    path: "/atms",
    operationId: "headAtms",
    invoke: (client, input) => client.headAtms(input),
  },
  {
    name: "get_branches",
    description: "Gets a list of all Branch objects with addresses, opening times and services.",
    method: "GET",
    path: "/branches",
    operationId: "getBranches",
    invoke: (client, input) => client.getBranches(input),
  },
  {
    name: "head_branches",
    description: "Gets header information on the current set of Branch data.",
    method: "HEAD",
    path: "/branches",
    operationId: "headBranches",
    invoke: (client, input) => client.headBranches(input),
  },
  {
    name: "get_business_current_accounts",
    description: "Gets a list of all Business Current Account products with fees, eligibility and benefits.",
    method: "GET",
    path: "/business-current-accounts",
    operationId: "getBusinessCurrentAccounts",
    invoke: (client, input) => client.getBusinessCurrentAccounts(input),
  },
  {
    name: "head_business_current_accounts",
    description: "Gets header information on the current set of Business Current Account data.",
    method: "HEAD",
    path: "/business-current-accounts",
    operationId: "headBusinessCurrentAccounts",
    invoke: (client, input) => client.headBusinessCurrentAccounts(input),
  },
  {
    name: "get_commercial_credit_cards",
    description: "Gets a list of all Commercial Credit Card products with rates, fees and eligibility.",
    method: "GET",
    path: "/commercial-credit-cards",
    operationId: "getCommercialCreditCards",
    invoke: (client, input) => client.getCommercialCreditCards(input),
  },
  {
    name: "head_commercial_credit_cards",
    description: "Gets header information on the current set of Commercial Credit Card data.",
    method: "HEAD",
    path: "/commercial-credit-cards",
    operationId: "headCommercialCreditCards",
    invoke: (client, input) => client.headCommercialCreditCards(input),
  },
  {
    name: "get_personal_current_accounts",
    description: "Gets a list of all Personal Current Account products with fees, eligibility and benefits.",
    method: "GET",
    path: "/personal-current-accounts",
    operationId: "getPersonalCurrentAccounts",
    invoke: (client, input) => client.getPersonalCurrentAccounts(input),
  },
  {
    name: "head_personal_current_accounts",
    description: "Gets header information on the current set of Personal Current Account data.",
    method: "HEAD",
    path: "/personal-current-accounts",
    operationId: "headPersonalCurrentAccounts",
    invoke: (client, input) => client.headPersonalCurrentAccounts(input),
  },
  {
    name: "get_unsecured_sme_loans",
    description: "Gets a list of all Unsecured SME Loan products with pricing, eligibility and fees.",
    method: "GET",
    path: "/unsecured-sme-loans",
    operationId: "getUnsecuredSmeLoans",
    invoke: (client, input) => client.getUnsecuredSmeLoans(input),
  },
  {
    name: "head_unsecured_sme_loans",
    description: "Gets header information on the current set of Unsecured SME Loan data.",
    method: "HEAD",
    path: "/unsecured-sme-loans",
    operationId: "headUnsecuredSmeLoans",
    invoke: (client, input) => client.headUnsecuredSmeLoans(input),
  },
];

export function createTool(definition: ToolDefinition, options: ClientOptions = {}): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: ConditionalRequestInput,
    handler: async (input: ConditionalRequestInput): Promise<McpToolResult> => {
      const parsed = ConditionalRequestInput.parse(input);
      return definition.invoke(new OpenBankingClient(options), parsed);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => createTool(definition, options));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
