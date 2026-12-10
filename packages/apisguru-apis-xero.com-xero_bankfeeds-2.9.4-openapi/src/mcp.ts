import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FeedConnection,
  type FeedConnections,
  type Statement,
  type Statements,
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

/** Semantic MCP server exposing every operation of the Xero Bank Feeds API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-xero.com-xero_bankfeeds-2.9.4-openapi";
const SERVER_VERSION = "0.0.1";

const creditDebitIndicatorSchema = z.enum(["CREDIT", "DEBIT"]);

const balanceSchema = z
  .object({
    amount: z.number().optional().describe("Unsigned balance amount, decimal(19,4)"),
    creditDebitIndicator: creditDebitIndicatorSchema.optional().describe("Credit or debit perspective"),
  })
  .strict();

const problemSchema = z
  .object({
    detail: z.string().max(255).optional().describe("Human readable detailed error description"),
    status: z.number().int().optional().describe("The numeric HTTP status code"),
    title: z.string().max(255).optional().describe("Human readable high level error description"),
    type: z.string().optional().describe("Identifies the type of error"),
  })
  .strict();

const feedConnectionSchema = z
  .object({
    accountId: z.string().uuid().optional().describe("Xero identifier for a bank account"),
    accountName: z.string().max(30).optional().describe("Account name used when creating a Xero bank account"),
    accountNumber: z.string().max(40).optional().describe("Account number used to match the feed"),
    accountToken: z.string().max(50).optional().describe("Financial institute account identifier"),
    accountType: z.enum(["BANK", "CREDITCARD"]).optional().describe("High level bank account type"),
    country: z.string().min(2).max(2).optional().describe("ISO-3166 alpha-2 country code"),
    currency: z.string().min(3).max(3).optional().describe("ISO-4217 currency code"),
    error: problemSchema.optional(),
    id: z.string().uuid().optional().describe("GUID used to identify the feed connection"),
    status: z.enum(["PENDING", "REJECTED"]).optional().describe("Current status of the feed connection"),
  })
  .strict();

const feedConnectionsSchema = z
  .object({
    items: z.array(feedConnectionSchema).optional().describe("Feed connections in the envelope"),
    pagination: z
      .object({
        itemCount: z.number().int().optional(),
        page: z.number().int().optional(),
        pageCount: z.number().int().optional(),
        pageSize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const statementLineSchema = z
  .object({
    amount: z.number().optional().describe("Transaction amount"),
    chequeNumber: z.string().max(20).optional().describe("The cheque/check number"),
    creditDebitIndicator: creditDebitIndicatorSchema.optional(),
    description: z.string().max(2000).optional().describe("Transaction description"),
    payeeName: z.string().max(255).optional().describe("Merchant or payee name"),
    postedDate: z.string().optional().describe("ISO-8601 date the transaction was processed"),
    reference: z.string().max(255).optional().describe("Optional field to enhance the description"),
    transactionId: z.string().optional().describe("Financial institute internal transaction identifier"),
  })
  .strict();

const statementSchema = z
  .object({
    endBalance: balanceSchema.optional(),
    endDate: z.string().optional().describe("Closing balance date ISO-8601 YYYY-MM-DD"),
    errors: z.array(problemSchema).optional(),
    feedConnectionId: z.string().uuid().optional().describe("Xero feed connection identifier"),
    id: z.string().uuid().optional().describe("GUID used to identify the statement"),
    startBalance: balanceSchema.optional(),
    startDate: z.string().optional().describe("Opening balance date ISO-8601 YYYY-MM-DD"),
    statementLineCount: z.number().int().optional(),
    statementLines: z.array(statementLineSchema).optional(),
    status: z.enum(["PENDING", "REJECTED", "DELIVERED"]).optional(),
  })
  .strict();

const statementsSchema = z
  .object({
    items: z.array(statementSchema).optional().describe("Statements in the envelope"),
    pagination: z
      .object({
        itemCount: z.number().int().optional(),
        page: z.number().int().optional(),
        pageCount: z.number().int().optional(),
        pageSize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tenantOnlySchema = z.object({}).strict();

const getFeedConnectionsSchema = z
  .object({
    page: z.number().int().optional().describe("Page number of the record set (10 records per set by default)"),
    pageSize: z.number().int().optional().describe("Number of records per page (default 10)"),
  })
  .strict();

const getStatementsSchema = z
  .object({
    page: z.number().int().optional().describe("Page number of the record set"),
    pageSize: z.number().int().optional().describe("Number of records per page (default 10)"),
    applicationId: z.string().optional().describe("Value sent as the Xero-Application-Id header"),
    userId: z.string().optional().describe("Value sent as the Xero-User-Id header"),
  })
  .strict();

const getStatementSchema = z
  .object({
    statementID: z.string().min(1).describe("Path parameter identifying the statement"),
    statementId: z.string().uuid().describe("Query parameter identifying the statement"),
  })
  .strict();

const feedConnectionIdSchema = z
  .object({
    id: z.string().uuid().describe("Unique identifier for the feed connection"),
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
      name: "get_feed_connections",
      description:
        "Search for available feed connections in Xero, paginated, from GET /FeedConnections.",
      method: "GET",
      path: "/FeedConnections",
      operationId: "getFeedConnections",
      inputSchema: getFeedConnectionsSchema,
      handler: (input) =>
        run(getFeedConnectionsSchema, input, async (parsed): Promise<FeedConnections> =>
          client.getFeedConnections({ page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "create_feed_connections",
      description: "Create one or more new feed connections from POST /FeedConnections.",
      method: "POST",
      path: "/FeedConnections",
      operationId: "createFeedConnections",
      inputSchema: feedConnectionsSchema,
      handler: (input) =>
        run(feedConnectionsSchema, input, async (parsed): Promise<FeedConnections> =>
          client.createFeedConnections(parsed)
        ),
    },
    {
      name: "delete_feed_connections",
      description: "Delete existing feed connections from POST /FeedConnections/DeleteRequests.",
      method: "POST",
      path: "/FeedConnections/DeleteRequests",
      operationId: "deleteFeedConnections",
      inputSchema: feedConnectionsSchema,
      handler: (input) =>
        run(feedConnectionsSchema, input, async (parsed): Promise<FeedConnections> =>
          client.deleteFeedConnections(parsed)
        ),
    },
    {
      name: "get_feed_connection",
      description: "Retrieve a single feed connection by unique id from GET /FeedConnections/{id}.",
      method: "GET",
      path: "/FeedConnections/{id}",
      operationId: "getFeedConnection",
      inputSchema: feedConnectionIdSchema,
      handler: (input) =>
        run(feedConnectionIdSchema, input, async (parsed): Promise<FeedConnection> =>
          client.getFeedConnection(parsed.id)
        ),
    },
    {
      name: "get_statements",
      description: "Retrieve all bank statements, paginated, from GET /Statements.",
      method: "GET",
      path: "/Statements",
      operationId: "getStatements",
      inputSchema: getStatementsSchema,
      handler: (input) =>
        run(getStatementsSchema, input, async (parsed): Promise<Statements> =>
          client.getStatements({
            page: parsed.page,
            pageSize: parsed.pageSize,
            applicationId: parsed.applicationId,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "create_statements",
      description: "Create one or more new bank statements from POST /Statements.",
      method: "POST",
      path: "/Statements",
      operationId: "createStatements",
      inputSchema: statementsSchema,
      handler: (input) =>
        run(statementsSchema, input, async (parsed): Promise<Statements> => client.createStatements(parsed)),
    },
    {
      name: "get_statement",
      description:
        "Retrieve a single statement based on its unique id from GET /Statements/{statementID}.",
      method: "GET",
      path: "/Statements/{statementID}",
      operationId: "getStatement",
      inputSchema: getStatementSchema,
      handler: (input) =>
        run(getStatementSchema, input, async (parsed): Promise<Statement> =>
          client.getStatement({ statementID: parsed.statementID, statementId: parsed.statementId })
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
