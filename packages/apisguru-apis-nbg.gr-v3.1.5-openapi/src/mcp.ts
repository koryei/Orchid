import { z } from "zod";
import {
  ApiError,
  NbgAccountInfoClient,
  type ClientOptions,
  type OBReadConsent1,
  type Sandbox,
  type SandboxRequest,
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

/** Semantic MCP server exposing every operation of the NBG account info API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nbg.gr-v3.1.5-openapi";
const SERVER_VERSION = "v3.1.5";

const emptySchema = z.object({}).strict();

const accountIdSchema = z
  .object({
    accountId: z
      .string()
      .min(1)
      .max(40)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "accountId must be a plain identifier")
      .describe("Account identifier assigned by the ASPSP"),
  })
  .strict();

const consentIdSchema = z
  .object({
    consentId: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "consentId must be a plain identifier")
      .describe("Consent identifier returned by POST /account-access-consents"),
  })
  .strict();

const statementSchema = z
  .object({
    accountId: z.string().min(1).max(40).describe("Account identifier"),
    statementId: z.string().min(1).max(40).describe("Statement identifier"),
  })
  .strict();

const statementListSchema = z
  .object({
    accountId: z.string().min(1).max(40).describe("Account identifier"),
    fromStatementDateTime: z
      .string()
      .datetime()
      .optional()
      .describe("ISO 8601 lower bound for statement dates"),
    toStatementDateTime: z
      .string()
      .datetime()
      .optional()
      .describe("ISO 8601 upper bound for statement dates"),
  })
  .strict();

const transactionListSchema = z
  .object({
    accountId: z.string().min(1).max(40).describe("Account identifier"),
    fromBookingDateTime: z
      .string()
      .datetime()
      .optional()
      .describe("ISO 8601 lower bound for booking dates"),
    toBookingDateTime: z
      .string()
      .datetime()
      .optional()
      .describe("ISO 8601 upper bound for booking dates"),
  })
  .strict();

const sandboxIdSchema = z
  .object({
    sandboxId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, "sandboxId must match ^[a-zA-Z0-9_-]+$")
      .describe("Sandbox identifier"),
  })
  .strict();

const permissionSchema = z.enum([
  "ReadAccountsBasic",
  "ReadAccountsDetail",
  "ReadBalances",
  "ReadBeneficiariesBasic",
  "ReadBeneficiariesDetail",
  "ReadDirectDebits",
  "ReadOffers",
  "ReadPAN",
  "ReadParty",
  "ReadPartyPSU",
  "ReadProducts",
  "ReadScheduledPaymentsBasic",
  "ReadScheduledPaymentsDetail",
  "ReadStandingOrdersBasic",
  "ReadStandingOrdersDetail",
  "ReadStatementsBasic",
  "ReadStatementsDetail",
  "ReadTransactionsBasic",
  "ReadTransactionsCredits",
  "ReadTransactionsDebits",
  "ReadTransactionsDetail",
]);

const consentBodySchema = z
  .object({
    Data: z
      .object({
        Permissions: z.array(permissionSchema).min(1).describe("Requested data clusters"),
        ExpirationDateTime: z.string().datetime().optional(),
        TransactionFromDateTime: z.string().datetime().optional(),
        TransactionToDateTime: z.string().datetime().optional(),
      })
      .strict(),
    Risk: z.record(z.unknown()).describe("Risk section forwarded to the ASPSP"),
  })
  .strict();

const sandboxRequestSchema = z
  .object({
    sandboxId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/)
      .describe("Sandbox identifier to create"),
  })
  .strict();

const sandboxImportSchema = z
  .object({
    sandboxId: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    users: z.array(z.record(z.unknown())).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data instanceof Uint8Array) {
    return { content: [{ type: "text", text: `application/pdf:${data.byteLength} bytes` }] };
  }
  if (data === undefined) {
    return { content: [{ type: "text", text: "No content" }] };
  }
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
export function createMcpTools(client: NbgAccountInfoClient): readonly McpTool[] {
  return [
    {
      name: "create_account_access_consent",
      description:
        "Create an Account Access Consent with the requested permissions via POST /account-access-consents.",
      method: "POST",
      path: "/account-access-consents",
      operationId: "createAccountAccessConsent",
      inputSchema: consentBodySchema,
      handler: (input) =>
        run(consentBodySchema, input, async (parsed) =>
          client.createAccountAccessConsent(parsed as OBReadConsent1)
        ),
    },
    {
      name: "delete_account_access_consent",
      description:
        "Revoke an Account Access Consent by Consent ID via DELETE /account-access-consents/{consentId}.",
      method: "DELETE",
      path: "/account-access-consents/{consentId}",
      operationId: "deleteAccountAccessConsent",
      inputSchema: consentIdSchema,
      handler: (input) =>
        run(consentIdSchema, input, async (parsed) =>
          client.deleteAccountAccessConsent(parsed.consentId)
        ),
    },
    {
      name: "get_account_access_consent",
      description:
        "Read an Account Access Consent by Consent ID via GET /account-access-consents/{consentId}.",
      method: "GET",
      path: "/account-access-consents/{consentId}",
      operationId: "getAccountAccessConsent",
      inputSchema: consentIdSchema,
      handler: (input) =>
        run(consentIdSchema, input, async (parsed) =>
          client.getAccountAccessConsent(parsed.consentId)
        ),
    },
    {
      name: "get_accounts",
      description: "List every account reachable through the consent via GET /accounts.",
      method: "GET",
      path: "/accounts",
      operationId: "getAccounts",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getAccounts()),
    },
    {
      name: "get_account",
      description: "Read a single account by Account ID via GET /accounts/{accountId}.",
      method: "GET",
      path: "/accounts/{accountId}",
      operationId: "getAccount",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.getAccount(parsed.accountId)),
    },
    {
      name: "get_balances",
      description:
        "Read the balances of an account via GET /accounts/{accountId}/balances.",
      method: "GET",
      path: "/accounts/{accountId}/balances",
      operationId: "getBalances",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.getBalances(parsed.accountId)),
    },
    {
      name: "get_beneficiaries",
      description:
        "Read the beneficiaries of an account via GET /accounts/{accountId}/beneficiaries.",
      method: "GET",
      path: "/accounts/{accountId}/beneficiaries",
      operationId: "getBeneficiaries",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.getBeneficiaries(parsed.accountId)),
    },
    {
      name: "get_account_parties",
      description: "Read the parties linked to an account via GET /accounts/{accountId}/parties.",
      method: "GET",
      path: "/accounts/{accountId}/parties",
      operationId: "getAccountParties",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.getAccountParties(parsed.accountId)),
    },
    {
      name: "get_account_party",
      description: "Read the party of an account via GET /accounts/{accountId}/party.",
      method: "GET",
      path: "/accounts/{accountId}/party",
      operationId: "getAccountParty",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.getAccountParty(parsed.accountId)),
    },
    {
      name: "get_scheduled_payments",
      description:
        "Read the scheduled payments of an account via GET /accounts/{accountId}/scheduled-payments.",
      method: "GET",
      path: "/accounts/{accountId}/scheduled-payments",
      operationId: "getScheduledPayments",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) =>
          client.getScheduledPayments(parsed.accountId)
        ),
    },
    {
      name: "get_standing_orders",
      description:
        "Read the standing orders of an account via GET /accounts/{accountId}/standing-orders.",
      method: "GET",
      path: "/accounts/{accountId}/standing-orders",
      operationId: "getStandingOrders",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.getStandingOrders(parsed.accountId)),
    },
    {
      name: "get_statements",
      description:
        "Read the statements of an account, optionally filtered by date, via GET /accounts/{accountId}/statements.",
      method: "GET",
      path: "/accounts/{accountId}/statements",
      operationId: "getStatements",
      inputSchema: statementListSchema,
      handler: (input) =>
        run(statementListSchema, input, async (parsed) =>
          client.getStatements(parsed.accountId, {
            fromStatementDateTime: parsed.fromStatementDateTime,
            toStatementDateTime: parsed.toStatementDateTime,
          })
        ),
    },
    {
      name: "get_statement",
      description:
        "Read a single statement via GET /accounts/{accountId}/statements/{statementId}.",
      method: "GET",
      path: "/accounts/{accountId}/statements/{statementId}",
      operationId: "getStatement",
      inputSchema: statementSchema,
      handler: (input) =>
        run(statementSchema, input, async (parsed) =>
          client.getStatement(parsed.accountId, parsed.statementId)
        ),
    },
    {
      name: "get_statement_file",
      description:
        "Download the PDF file of a statement via GET /accounts/{accountId}/statements/{statementId}/file.",
      method: "GET",
      path: "/accounts/{accountId}/statements/{statementId}/file",
      operationId: "getStatementFile",
      inputSchema: statementSchema,
      handler: (input) =>
        run(statementSchema, input, async (parsed) =>
          client.getStatementFile(parsed.accountId, parsed.statementId)
        ),
    },
    {
      name: "get_statement_transactions",
      description:
        "Read the transactions of a statement via GET /accounts/{accountId}/statements/{statementId}/transactions.",
      method: "GET",
      path: "/accounts/{accountId}/statements/{statementId}/transactions",
      operationId: "getStatementTransactions",
      inputSchema: statementSchema,
      handler: (input) =>
        run(statementSchema, input, async (parsed) =>
          client.getStatementTransactions(parsed.accountId, parsed.statementId)
        ),
    },
    {
      name: "get_transactions",
      description:
        "Read the transactions of an account, optionally filtered by booking date, via GET /accounts/{accountId}/transactions.",
      method: "GET",
      path: "/accounts/{accountId}/transactions",
      operationId: "getTransactions",
      inputSchema: transactionListSchema,
      handler: (input) =>
        run(transactionListSchema, input, async (parsed) =>
          client.getTransactions(parsed.accountId, {
            fromBookingDateTime: parsed.fromBookingDateTime,
            toBookingDateTime: parsed.toBookingDateTime,
          })
        ),
    },
    {
      name: "get_party",
      description: "Read the party attached to the consent via GET /party.",
      method: "GET",
      path: "/party",
      operationId: "getParty",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getParty()),
    },
    {
      name: "create_sandbox",
      description: "Create a new mock sandbox with generated users and data via POST /sandbox.",
      method: "POST",
      path: "/sandbox",
      operationId: "createSandbox",
      inputSchema: sandboxRequestSchema,
      handler: (input) =>
        run(sandboxRequestSchema, input, async (parsed) =>
          client.createSandbox(parsed as SandboxRequest)
        ),
    },
    {
      name: "import_sandbox",
      description: "Import a sandbox definition via PUT /sandbox.",
      method: "PUT",
      path: "/sandbox",
      operationId: "importSandbox",
      inputSchema: sandboxImportSchema,
      handler: (input) =>
        run(sandboxImportSchema, input, async (parsed) =>
          client.importSandbox(parsed as Sandbox)
        ),
    },
    {
      name: "delete_sandbox",
      description: "Delete a sandbox by Sandbox ID via DELETE /sandbox/{sandboxId}.",
      method: "DELETE",
      path: "/sandbox/{sandboxId}",
      operationId: "deleteSandbox",
      inputSchema: sandboxIdSchema,
      handler: (input) =>
        run(sandboxIdSchema, input, async (parsed) => client.deleteSandbox(parsed.sandboxId)),
    },
    {
      name: "export_sandbox",
      description: "Export a sandbox definition by Sandbox ID via GET /sandbox/{sandboxId}.",
      method: "GET",
      path: "/sandbox/{sandboxId}",
      operationId: "exportSandbox",
      inputSchema: sandboxIdSchema,
      handler: (input) =>
        run(sandboxIdSchema, input, async (parsed) => client.exportSandbox(parsed.sandboxId)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NbgAccountInfoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NbgAccountInfoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NbgAccountInfoClient());

export type { ClientOptions };
