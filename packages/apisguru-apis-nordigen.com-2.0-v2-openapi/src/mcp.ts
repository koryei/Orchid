import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Nordigen API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nordigen.com-2.0-v2-openapi";
const SERVER_VERSION = "0.0.1";

const pathParam = z.string().min(1).describe("Path parameter value");
const queryValue = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z
  .record(z.string(), queryValue)
  .optional()
  .describe("Query-string parameters, e.g. { country: 'GB', limit: 100 }");
const bodySchema = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("JSON request body for the operation");

const idOnly = z.object({ id: pathParam }).strict();
const idWithQuery = z.object({ id: pathParam, query: querySchema }).strict();
const idWithBody = z.object({ id: pathParam, body: bodySchema }).strict();
const queryOnly = z.object({ query: querySchema }).strict();
const bodyOnly = z.object({ body: bodySchema }).strict();
const emptySchema = z.object({}).strict();

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
}

const DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "get_premium_account_transactions",
    description: "Access premium transactions of one account.",
    method: "GET",
    path: "/api/v2/accounts/premium/{id}/transactions/",
    operationId: "retrieve account transactions v2",
    inputSchema: idWithQuery,
  },
  {
    name: "get_account",
    description: "Access account metadata such as processing status and IBAN.",
    method: "GET",
    path: "/api/v2/accounts/{id}/",
    operationId: "retrieve account metadata",
    inputSchema: idOnly,
  },
  {
    name: "get_account_balances",
    description: "Access account balances in Berlin Group PSD2 format.",
    method: "GET",
    path: "/api/v2/accounts/{id}/balances/",
    operationId: "retrieve account balances v2",
    inputSchema: idOnly,
  },
  {
    name: "get_account_details",
    description: "Access account details in Berlin Group PSD2 format.",
    method: "GET",
    path: "/api/v2/accounts/{id}/details/",
    operationId: "retrieve account details v2",
    inputSchema: idOnly,
  },
  {
    name: "get_account_transactions",
    description: "Access account transactions in Berlin Group PSD2 format.",
    method: "GET",
    path: "/api/v2/accounts/{id}/transactions/",
    operationId: "retrieve account transactions v2_2",
    inputSchema: idWithQuery,
  },
  {
    name: "list_end_user_agreements",
    description: "Retrieve all end-user agreements for the company.",
    method: "GET",
    path: "/api/v2/agreements/enduser/",
    operationId: "retrieve all EUAs for an end user v2",
    inputSchema: queryOnly,
  },
  {
    name: "create_end_user_agreement",
    description: "Create a new end-user agreement for an institution.",
    method: "POST",
    path: "/api/v2/agreements/enduser/",
    operationId: "create EUA v2",
    inputSchema: bodyOnly,
  },
  {
    name: "delete_end_user_agreement",
    description: "Delete a non-accepted end-user agreement by ID.",
    method: "DELETE",
    path: "/api/v2/agreements/enduser/{id}/",
    operationId: "delete EUA by id v2",
    inputSchema: idOnly,
  },
  {
    name: "get_end_user_agreement",
    description: "Retrieve an end-user agreement by ID.",
    method: "GET",
    path: "/api/v2/agreements/enduser/{id}/",
    operationId: "retrieve EUA by id v2",
    inputSchema: idOnly,
  },
  {
    name: "accept_end_user_agreement",
    description: "Accept an end-user agreement via the API.",
    method: "PUT",
    path: "/api/v2/agreements/enduser/{id}/accept/",
    operationId: "accept EUA",
    inputSchema: idWithBody,
  },
  {
    name: "list_institutions",
    description: "List all available institutions, optionally filtered by country.",
    method: "GET",
    path: "/api/v2/institutions/",
    operationId: "retrieve all supported Institutions in a given country",
    inputSchema: queryOnly,
  },
  {
    name: "get_institution",
    description: "Get details about a specific institution.",
    method: "GET",
    path: "/api/v2/institutions/{id}/",
    operationId: "retrieve institution",
    inputSchema: idOnly,
  },
  {
    name: "list_payments",
    description: "Retrieve all payments belonging to the company.",
    method: "GET",
    path: "/api/v2/payments/",
    operationId: "list payments",
    inputSchema: queryOnly,
  },
  {
    name: "create_payment",
    description: "Create a payment initiation request.",
    method: "POST",
    path: "/api/v2/payments/",
    operationId: "create payment",
    inputSchema: bodyOnly,
  },
  {
    name: "list_payment_accounts",
    description: "Retrieve all payment creditor accounts.",
    method: "GET",
    path: "/api/v2/payments/account/",
    operationId: "retrieve all payment creditor accounts",
    inputSchema: emptySchema,
  },
  {
    name: "list_creditors",
    description: "List registered creditor accounts with optional filters.",
    method: "GET",
    path: "/api/v2/payments/creditors/",
    operationId: "payments_creditors_list",
    inputSchema: queryOnly,
  },
  {
    name: "create_creditor",
    description: "Register a new creditor account.",
    method: "POST",
    path: "/api/v2/payments/creditors/",
    operationId: "payments_creditors_create",
    inputSchema: bodyOnly,
  },
  {
    name: "delete_creditor",
    description: "Delete a registered creditor account by ID.",
    method: "DELETE",
    path: "/api/v2/payments/creditors/{id}/",
    operationId: "payments_creditors_destroy",
    inputSchema: idOnly,
  },
  {
    name: "get_creditor",
    description: "Retrieve a registered creditor account by ID.",
    method: "GET",
    path: "/api/v2/payments/creditors/{id}/",
    operationId: "payments_creditors_retrieve",
    inputSchema: idOnly,
  },
  {
    name: "get_payment_fields",
    description: "List the minimum required payment fields for an institution.",
    method: "GET",
    path: "/api/v2/payments/fields/{institution_id}/",
    operationId: "list minimum required fields for institution",
    inputSchema: z.object({ institution_id: pathParam }).strict(),
  },
  {
    name: "delete_payment",
    description: "Delete a periodic payment by ID.",
    method: "DELETE",
    path: "/api/v2/payments/{id}/",
    operationId: "delete periodic payment",
    inputSchema: idOnly,
  },
  {
    name: "get_payment",
    description: "Retrieve a payment by ID.",
    method: "GET",
    path: "/api/v2/payments/{id}/",
    operationId: "retrieve payment",
    inputSchema: idOnly,
  },
  {
    name: "submit_payment",
    description: "Initiate the payment on the bank side and return its details.",
    method: "POST",
    path: "/api/v2/payments/{id}/submit/",
    operationId: "payments_submit_create",
    inputSchema: idWithBody,
  },
  {
    name: "list_requisitions",
    description: "Retrieve all requisitions belonging to the company.",
    method: "GET",
    path: "/api/v2/requisitions/",
    operationId: "retrieve all requisitions",
    inputSchema: queryOnly,
  },
  {
    name: "create_requisition",
    description: "Create a new requisition for an institution.",
    method: "POST",
    path: "/api/v2/requisitions/",
    operationId: "requisition created",
    inputSchema: bodyOnly,
  },
  {
    name: "delete_requisition",
    description: "Delete a requisition and its end-user agreement by ID.",
    method: "DELETE",
    path: "/api/v2/requisitions/{id}/",
    operationId: "delete requisition by id v2",
    inputSchema: idOnly,
  },
  {
    name: "get_requisition",
    description: "Retrieve a requisition by ID.",
    method: "GET",
    path: "/api/v2/requisitions/{id}/",
    operationId: "requisition by id",
    inputSchema: idOnly,
  },
  {
    name: "obtain_token",
    description: "Obtain a JWT access/refresh pair from secret id and secret key.",
    method: "POST",
    path: "/api/v2/token/new/",
    operationId: "JWT Obtain",
    inputSchema: bodyOnly,
  },
  {
    name: "refresh_token",
    description: "Refresh an access token using a refresh token.",
    method: "POST",
    path: "/api/v2/token/refresh/",
    operationId: "JWT Refresh",
    inputSchema: bodyOnly,
  },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ParsedInput {
  readonly pathParams: Record<string, string>;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
}

function toParsed(input: unknown): ParsedInput {
  const record = (input ?? {}) as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : undefined;
  const institutionId =
    typeof record.institution_id === "string" ? record.institution_id : undefined;
  const pathParams: Record<string, string> = {};
  if (id !== undefined) {
    pathParams.id = id;
  }
  if (institutionId !== undefined) {
    pathParams.institution_id = institutionId;
  }
  const query =
    record.query && typeof record.query === "object" && !Array.isArray(record.query)
      ? (record.query as Record<string, string | number | boolean>)
      : undefined;
  return { pathParams, query, body: record.body };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFINITIONS.map((definition): McpTool => {
    const handler = async (input: unknown): Promise<McpToolResult> => {
      const parsed = definition.inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      const call = toParsed(parsed.data);
      try {
        const data = await client.request(definition.method, definition.path, {
          pathParams: call.pathParams,
          query: call.query,
          body: call.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    };
    return {
      name: definition.name,
      description: definition.description,
      method: definition.method,
      path: definition.path,
      operationId: definition.operationId,
      inputSchema: definition.inputSchema,
      handler,
    };
  });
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
