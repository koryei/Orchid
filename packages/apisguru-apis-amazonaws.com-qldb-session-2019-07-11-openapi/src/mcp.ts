/**
 * Semantic MCP server for the Amazon QLDB Session data plane (2019-07-11).
 *
 * The one OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  QldbSessionClient,
  type JsonObject,
  type SendCommandRequest,
  type SendCommandResult,
} from "./client";

const ionSchema = z
  .string()
  .min(1)
  .describe("Amazon Ion value, serialized as text or base64-encoded binary.");

const valueHolderSchema = z
  .object({
    IonBinary: ionSchema.max(131072).optional().describe("Ion binary value, base64 encoded."),
    IonText: ionSchema.max(1048576).optional().describe("Ion plaintext value."),
  })
  .describe("A statement parameter or result value in one or more encodings.");

const transactionIdSchema = z
  .string()
  .min(22)
  .max(22)
  .regex(/^[A-Za-z-0-9]+$/)
  .describe("Transaction identifier issued by StartTransaction.");

const sessionTokenSchema = z
  .string()
  .min(4)
  .max(1024)
  .regex(/^[A-Za-z-0-9+/=]+$/)
  .describe("Session token issued by StartSession, required for every later command.");

const pageTokenSchema = z
  .string()
  .min(4)
  .max(1024)
  .regex(/^[A-Za-z-0-9+/=]+$/)
  .describe("Next page token returned in a previous ExecuteStatement or FetchPage result.");

const ledgerNameSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^(?!^.*--)(?!^[0-9]+$)(?!^-)(?!.*-$)^[A-Za-z0-9-]+$/)
  .describe("Name of the ledger to open a session against.");

const statementSchema = z
  .string()
  .min(1)
  .max(100000)
  .describe("PartiQL statement to execute inside the transaction.");

const startSessionSchema = z
  .object({ LedgerName: ledgerNameSchema })
  .describe("Command to start a new session and obtain a session token.");

const startTransactionSchema = z
  .object({})
  .describe("Command to start a new transaction.");

const endSessionSchema = z.object({}).describe("Command to end the current session.");

const commitTransactionSchema = z
  .object({
    TransactionId: transactionIdSchema,
    CommitDigest: z
      .string()
      .describe(
        "Commit digest computed by the client; QLDB rejects the commit when it does not match the digest it computed."
      ),
  })
  .describe("Command to commit the specified transaction.");

const abortTransactionSchema = z
  .object({})
  .describe("Command to abort the current transaction.");

const executeStatementSchema = z
  .object({
    TransactionId: transactionIdSchema,
    Statement: statementSchema,
    Parameters: z
      .array(valueHolderSchema)
      .optional()
      .describe("Values bound to the placeholders of a parameterized statement."),
  })
  .describe("Command to execute a statement in the specified transaction.");

const fetchPageSchema = z
  .object({
    TransactionId: transactionIdSchema,
    NextPageToken: pageTokenSchema,
  })
  .describe("Command to fetch the next page of a statement result.");

/** Strict input schema of the SendCommand MCP tool. */
export const sendCommandInputSchema = z
  .object({
    SessionToken: sessionTokenSchema.optional(),
    StartSession: startSessionSchema.optional(),
    StartTransaction: startTransactionSchema.optional(),
    EndSession: endSessionSchema.optional(),
    CommitTransaction: commitTransactionSchema.optional(),
    AbortTransaction: abortTransactionSchema.optional(),
    ExecuteStatement: executeStatementSchema.optional(),
    FetchPage: fetchPageSchema.optional(),
  })
  .describe(
    "One QLDB Session command envelope: at most one command field per call, plus the session token once a session exists."
  );

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: QldbSessionClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: QldbSessionClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: QldbSessionClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: QldbSessionClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): QldbSessionClient {
  if (sharedClient === null) {
    sharedClient = new QldbSessionClient();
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
    handler: (input: unknown, client?: QldbSessionClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "SendCommand",
    description:
      "Sends one command to an Amazon QLDB ledger: start or end a session, start, commit or abort a transaction, execute a PartiQL statement and fetch further result pages.",
    method: "POST",
    path: "/#X-Amz-Target=QLDBSession.SendCommand",
    inputSchema: sendCommandInputSchema,
    handler: (input, client) =>
      client.sendCommand(input as SendCommandRequest) as Promise<SendCommandResult>,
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
  client?: QldbSessionClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
