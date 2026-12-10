import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BalanceTransfer,
  type ClientOptions,
  type CreditTransfer,
  type ListBalanceTransfersResponse,
  type ListCreditTransfersResponse,
  type Subaccount,
  type SubaccountsAllResponse,
  type TransferNumberResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Subaccounts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-subaccounts-1.0.8-openapi";
const SERVER_VERSION = "1.0.8";

const apiKeyField = z.string().min(1).describe("ID of the primary account, e.g. acc6111f");

const subaccountKeyField = z.string().min(1).describe("ID of the subaccount, e.g. bbe6222f");

const transferListSchema = z
  .object({
    api_key: apiKeyField,
    start_date: z.string().min(1).describe("Start of the retrieval period (ISO 8601)"),
    end_date: z.string().min(1).optional().describe("End of the retrieval period (ISO 8601)"),
    subaccount: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional()
      .describe("Subaccount(s) to filter by"),
  })
  .strict();

const transferBodySchema = z
  .object({
    api_key: apiKeyField,
    from: z.string().min(1).describe("Account the amount is transferred from"),
    to: z.string().min(1).describe("Account the amount is transferred to"),
    amount: z.number().describe("Amount to transfer"),
    reference: z.string().optional().describe("Reference added to the audit log"),
  })
  .strict();

const apiKeyOnlySchema = z.object({ api_key: apiKeyField }).strict();

const createSubaccountSchema = z
  .object({
    api_key: apiKeyField,
    name: z.string().min(1).max(80).describe("Name of the subaccount"),
    secret: z.string().min(1).optional().describe("API secret of the subaccount"),
    use_primary_account_balance: z
      .boolean()
      .optional()
      .describe("Whether the subaccount shares the primary account balance"),
  })
  .strict();

const subaccountPathSchema = z.object({ api_key: apiKeyField, subaccount_key: subaccountKeyField }).strict();

const modifySubaccountSchema = z
  .object({
    api_key: apiKeyField,
    subaccount_key: subaccountKeyField,
    name: z.string().min(1).optional().describe("New name of the subaccount"),
    suspended: z.boolean().optional().describe("Suspension status of the subaccount"),
    use_primary_account_balance: z
      .boolean()
      .optional()
      .describe("Whether the subaccount shares the primary account balance"),
  })
  .strict();

const transferNumberSchema = z
  .object({
    api_key: apiKeyField,
    country: z.string().min(1).optional().describe("Two character country code (ISO 3166-1 alpha-2)"),
    from: z.string().min(1).optional().describe("Account the number is transferred from"),
    number: z.number().optional().describe("Number to transfer"),
    to: z.string().min(1).optional().describe("Account the number is transferred to"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "retrieve_balance_transfers",
      description:
        "Retrieve a list of balance transfers for a primary account within a time period (GET /{api_key}/balance-transfers).",
      method: "GET",
      path: "/{api_key}/balance-transfers",
      operationId: "retrieveBalanceTransfers",
      inputSchema: transferListSchema,
      handler: (input) =>
        run(
          transferListSchema,
          input,
          async (parsed): Promise<ListBalanceTransfersResponse> =>
            client.retrieveBalanceTransfers(parsed.api_key, {
              start_date: parsed.start_date,
              end_date: parsed.end_date,
              subaccount: parsed.subaccount,
            })
        ),
    },
    {
      name: "transfer_balance",
      description:
        "Transfer balance between a primary account and one of its subaccounts (POST /{api_key}/balance-transfers).",
      method: "POST",
      path: "/{api_key}/balance-transfers",
      operationId: "transferBalance",
      inputSchema: transferBodySchema,
      handler: (input) =>
        run(
          transferBodySchema,
          input,
          async (parsed): Promise<BalanceTransfer> =>
            client.transferBalance(parsed.api_key, {
              from: parsed.from,
              to: parsed.to,
              amount: parsed.amount,
              reference: parsed.reference,
            })
        ),
    },
    {
      name: "retrieve_credit_transfers",
      description:
        "Retrieve a list of credit transfers for a primary account within a time period (GET /{api_key}/credit-transfers).",
      method: "GET",
      path: "/{api_key}/credit-transfers",
      operationId: "retrieveCreditTransfers",
      inputSchema: transferListSchema,
      handler: (input) =>
        run(
          transferListSchema,
          input,
          async (parsed): Promise<ListCreditTransfersResponse> =>
            client.retrieveCreditTransfers(parsed.api_key, {
              start_date: parsed.start_date,
              end_date: parsed.end_date,
              subaccount: parsed.subaccount,
            })
        ),
    },
    {
      name: "transfer_credit",
      description:
        "Transfer credit limit between a primary account and one of its subaccounts (POST /{api_key}/credit-transfers).",
      method: "POST",
      path: "/{api_key}/credit-transfers",
      operationId: "transferCredit",
      inputSchema: transferBodySchema,
      handler: (input) =>
        run(
          transferBodySchema,
          input,
          async (parsed): Promise<CreditTransfer> =>
            client.transferCredit(parsed.api_key, {
              from: parsed.from,
              to: parsed.to,
              amount: parsed.amount,
              reference: parsed.reference,
            })
        ),
    },
    {
      name: "retrieve_subaccounts_list",
      description: "Get every subaccount owned by the primary account (GET /{api_key}/subaccounts).",
      method: "GET",
      path: "/{api_key}/subaccounts",
      operationId: "retrieveSubaccountsList",
      inputSchema: apiKeyOnlySchema,
      handler: (input) =>
        run(
          apiKeyOnlySchema,
          input,
          async (parsed): Promise<SubaccountsAllResponse> => client.retrieveSubaccountsList(parsed.api_key)
        ),
    },
    {
      name: "create_subaccount",
      description: "Create a subaccount for a given primary account (POST /{api_key}/subaccounts).",
      method: "POST",
      path: "/{api_key}/subaccounts",
      operationId: "createSubAccount",
      inputSchema: createSubaccountSchema,
      handler: (input) =>
        run(createSubaccountSchema, input, async (parsed) =>
          client.createSubAccount(parsed.api_key, {
            name: parsed.name,
            secret: parsed.secret,
            use_primary_account_balance: parsed.use_primary_account_balance,
          })
        ),
    },
    {
      name: "retrieve_subaccount",
      description:
        "Get the information of a subaccount specified by its API key (GET /{api_key}/subaccounts/{subaccount_key}).",
      method: "GET",
      path: "/{api_key}/subaccounts/{subaccount_key}",
      operationId: "retrieveSubaccount",
      inputSchema: subaccountPathSchema,
      handler: (input) =>
        run(
          subaccountPathSchema,
          input,
          async (parsed): Promise<Subaccount> =>
            client.retrieveSubaccount(parsed.api_key, parsed.subaccount_key)
        ),
    },
    {
      name: "modify_subaccount",
      description:
        "Change one or more properties of a subaccount (PATCH /{api_key}/subaccounts/{subaccount_key}).",
      method: "PATCH",
      path: "/{api_key}/subaccounts/{subaccount_key}",
      operationId: "modifySubaccount",
      inputSchema: modifySubaccountSchema,
      handler: (input) =>
        run(
          modifySubaccountSchema,
          input,
          async (parsed): Promise<Subaccount> =>
            client.modifySubaccount(parsed.api_key, parsed.subaccount_key, {
              name: parsed.name,
              suspended: parsed.suspended,
              use_primary_account_balance: parsed.use_primary_account_balance,
            })
        ),
    },
    {
      name: "transfer_number",
      description: "Transfer a number from one account to another (POST /{api_key}/transfer-number).",
      method: "POST",
      path: "/{api_key}/transfer-number",
      operationId: "transferNumber",
      inputSchema: transferNumberSchema,
      handler: (input) =>
        run(
          transferNumberSchema,
          input,
          async (parsed): Promise<TransferNumberResponse> =>
            client.transferNumber(parsed.api_key, {
              country: parsed.country,
              from: parsed.from,
              number: parsed.number,
              to: parsed.to,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
