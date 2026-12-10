/**
 * Semantic MCP server for the Adyen POS Terminal Management API (v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TerminalManagementClient,
  type AssignTerminalsRequest,
  type AssignTerminalsResponse,
  type FindTerminalRequest,
  type FindTerminalResponse,
  type GetStoresUnderAccountRequest,
  type GetStoresUnderAccountResponse,
  type GetTerminalDetailsRequest,
  type GetTerminalDetailsResponse,
  type GetTerminalsUnderAccountRequest,
  type GetTerminalsUnderAccountResponse,
  type SDKConfig,
} from "./client";

const companyAccountSchema = z
  .string()
  .min(1)
  .describe("Your company account, for example YOUR_COMPANY_ACCOUNT.");

const merchantAccountSchema = z
  .string()
  .min(1)
  .describe("The merchant account code, for example YOUR_MERCHANT_ACCOUNT.");

const storeSchema = z.string().min(1).describe("The store code, for example YOUR_STORE.");

const terminalIdSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9]+-[A-Za-z0-9]+$/, "Expected a terminal ID in the format [Device model]-[Serial number]")
  .describe("Unique terminal ID in the format [Device model]-[Serial number], for example V400m-324689776.");

export const assignTerminalsInput = z
  .object({
    companyAccount: companyAccountSchema,
    merchantAccount: merchantAccountSchema.optional(),
    merchantInventory: z
      .boolean()
      .optional()
      .describe(
        "Set true to assign the terminals to the merchant inventory (they cannot be boarded), false to make them in-store terminals."
      ),
    store: storeSchema.optional(),
    terminals: z
      .array(terminalIdSchema)
      .min(1)
      .describe("Terminal IDs to assign, reassign, or return to the company inventory."),
  })
  .strict();

export const findTerminalInput = z
  .object({
    terminal: terminalIdSchema,
  })
  .strict();

export const getStoresUnderAccountInput = z
  .object({
    companyAccount: companyAccountSchema,
    merchantAccount: merchantAccountSchema.optional(),
  })
  .strict();

export const getTerminalDetailsInput = z
  .object({
    terminal: terminalIdSchema,
  })
  .strict();

export const getTerminalsUnderAccountInput = z
  .object({
    companyAccount: companyAccountSchema,
    merchantAccount: merchantAccountSchema.optional(),
    store: storeSchema.optional(),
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
  const client = new TerminalManagementClient(config);
  return [
    {
      name: "assignTerminals",
      description:
        "Assigns one or more payment terminals to a merchant account or store, reassigns them between accounts, or returns them to company inventory.",
      method: "POST",
      path: "/assignTerminals",
      inputSchema: assignTerminalsInput,
      handler: async (input: unknown): Promise<AssignTerminalsResponse> => {
        const parsed = assignTerminalsInput.parse(input);
        const body: AssignTerminalsRequest = {
          companyAccount: parsed.companyAccount,
          terminals: parsed.terminals,
          ...(parsed.merchantAccount !== undefined ? { merchantAccount: parsed.merchantAccount } : {}),
          ...(parsed.merchantInventory !== undefined ? { merchantInventory: parsed.merchantInventory } : {}),
          ...(parsed.store !== undefined ? { store: parsed.store } : {}),
        };
        return client.assignTerminals(body);
      },
    },
    {
      name: "findTerminal",
      description:
        "Returns the company account, merchant account, or store that a payment terminal is assigned to.",
      method: "POST",
      path: "/findTerminal",
      inputSchema: findTerminalInput,
      handler: async (input: unknown): Promise<FindTerminalResponse> => {
        const parsed = findTerminalInput.parse(input);
        const body: FindTerminalRequest = { terminal: parsed.terminal };
        return client.findTerminal(body);
      },
    },
    {
      name: "getStoresUnderAccount",
      description:
        "Returns the stores associated with a company account or a merchant account, including the status of each store.",
      method: "POST",
      path: "/getStoresUnderAccount",
      inputSchema: getStoresUnderAccountInput,
      handler: async (input: unknown): Promise<GetStoresUnderAccountResponse> => {
        const parsed = getStoresUnderAccountInput.parse(input);
        const body: GetStoresUnderAccountRequest = {
          companyAccount: parsed.companyAccount,
          ...(parsed.merchantAccount !== undefined ? { merchantAccount: parsed.merchantAccount } : {}),
        };
        return client.getStoresUnderAccount(body);
      },
    },
    {
      name: "getTerminalDetails",
      description:
        "Returns the details of a payment terminal, including where the terminal is assigned to and its connectivity information.",
      method: "POST",
      path: "/getTerminalDetails",
      inputSchema: getTerminalDetailsInput,
      handler: async (input: unknown): Promise<GetTerminalDetailsResponse> => {
        const parsed = getTerminalDetailsInput.parse(input);
        const body: GetTerminalDetailsRequest = { terminal: parsed.terminal };
        return client.getTerminalDetails(body);
      },
    },
    {
      name: "getTerminalsUnderAccount",
      description:
        "Returns the payment terminals associated with a company account, merchant account, or store, showing whether they are in inventory or in-store.",
      method: "POST",
      path: "/getTerminalsUnderAccount",
      inputSchema: getTerminalsUnderAccountInput,
      handler: async (input: unknown): Promise<GetTerminalsUnderAccountResponse> => {
        const parsed = getTerminalsUnderAccountInput.parse(input);
        const body: GetTerminalsUnderAccountRequest = {
          companyAccount: parsed.companyAccount,
          ...(parsed.merchantAccount !== undefined ? { merchantAccount: parsed.merchantAccount } : {}),
          ...(parsed.store !== undefined ? { store: parsed.store } : {}),
        };
        return client.getTerminalsUnderAccount(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
