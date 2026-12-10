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

/** Semantic MCP server exposing every operation of the Twilio Accounts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_accounts_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const sidSchema = z
  .string()
  .regex(/^CR[0-9a-fA-F]{32}$/, "Twilio Credential SID (CR followed by 32 hex characters)");

const accountSidSchema = z
  .string()
  .regex(/^AC[0-9a-fA-F]{32}$/, "Twilio Account SID (AC followed by 32 hex characters)");

const phoneNumberSchema = z
  .string()
  .regex(/^\+[1-9]\d{1,14}$/, "Phone number in E.164 format, for example +15558675309");

const friendlyNameSchema = z.string().max(64).describe("Up to 64 characters describing the resource");

const pageSchema = z
  .object({
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("How many resources to return in each list page (default 50, maximum 1000)"),
    page: z.number().int().min(0).optional().describe("The page index, simply for client state"),
    pageToken: z.string().optional().describe("The page token provided by the API"),
  })
  .strict();

const noParamsSchema = z.object({}).strict();

const sidParamsSchema = z.object({ sid: sidSchema }).strict();

const safeListParamsSchema = z.object({ phoneNumber: phoneNumberSchema }).strict();

const createAwsSchema = z
  .object({
    credentials: z
      .string()
      .min(1)
      .describe("AWS access credentials formatted as <AWS_ACCESS_KEY_ID>:<AWS_SECRET_ACCESS_KEY>"),
    accountSid: accountSidSchema
      .optional()
      .describe("The SID of the Subaccount this Credential is associated with"),
    friendlyName: friendlyNameSchema.optional(),
  })
  .strict();

const updateAwsSchema = z
  .object({
    sid: sidSchema,
    friendlyName: friendlyNameSchema.optional(),
  })
  .strict();

const createPublicKeySchema = z
  .object({
    publicKey: z.string().min(1).describe("A URL encoded representation of the public key"),
    accountSid: accountSidSchema
      .optional()
      .describe("The SID of the Subaccount this Credential is associated with"),
    friendlyName: friendlyNameSchema.optional(),
  })
  .strict();

const updatePublicKeySchema = z
  .object({
    sid: sidSchema,
    friendlyName: friendlyNameSchema.optional(),
  })
  .strict();

const listAwsSchema = pageSchema;

const listPublicKeySchema = pageSchema;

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

async function runTool<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => runTool(spec.inputSchema, input, spec.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "update_auth_token_promotion",
      description:
        "Promote the secondary Auth Token to primary; afterwards the old primary Auth Token stops working.",
      method: "POST",
      path: "/v1/AuthTokens/Promote",
      operationId: "UpdateAuthTokenPromotion",
      inputSchema: noParamsSchema,
      execute: () => client.updateAuthTokenPromotion(),
    }),
    defineTool({
      name: "delete_secondary_auth_token",
      description: "Delete the secondary Auth Token of the account.",
      method: "DELETE",
      path: "/v1/AuthTokens/Secondary",
      operationId: "DeleteSecondaryAuthToken",
      inputSchema: noParamsSchema,
      execute: () => client.deleteSecondaryAuthToken(),
    }),
    defineTool({
      name: "create_secondary_auth_token",
      description: "Create a new secondary Auth Token for the account.",
      method: "POST",
      path: "/v1/AuthTokens/Secondary",
      operationId: "CreateSecondaryAuthToken",
      inputSchema: noParamsSchema,
      execute: () => client.createSecondaryAuthToken(),
    }),
    defineTool({
      name: "list_credential_aws",
      description: "Retrieve a page of AWS Credentials belonging to the account making the request.",
      method: "GET",
      path: "/v1/Credentials/AWS",
      operationId: "ListCredentialAws",
      inputSchema: listAwsSchema,
      execute: (input) => client.listCredentialAws(input),
    }),
    defineTool({
      name: "create_credential_aws",
      description: "Create a new AWS Credential from an access key id and secret access key pair.",
      method: "POST",
      path: "/v1/Credentials/AWS",
      operationId: "CreateCredentialAws",
      inputSchema: createAwsSchema,
      execute: (input) => client.createCredentialAws(input),
    }),
    defineTool({
      name: "delete_credential_aws",
      description: "Delete an AWS Credential from the account by its SID.",
      method: "DELETE",
      path: "/v1/Credentials/AWS/{Sid}",
      operationId: "DeleteCredentialAws",
      inputSchema: sidParamsSchema,
      execute: (input) => client.deleteCredentialAws(input.sid),
    }),
    defineTool({
      name: "fetch_credential_aws",
      description: "Fetch the AWS Credential identified by the provided Credential SID.",
      method: "GET",
      path: "/v1/Credentials/AWS/{Sid}",
      operationId: "FetchCredentialAws",
      inputSchema: sidParamsSchema,
      execute: (input) => client.fetchCredentialAws(input.sid),
    }),
    defineTool({
      name: "update_credential_aws",
      description: "Modify the friendly name of an existing AWS Credential.",
      method: "POST",
      path: "/v1/Credentials/AWS/{Sid}",
      operationId: "UpdateCredentialAws",
      inputSchema: updateAwsSchema,
      execute: (input) => client.updateCredentialAws(input.sid, { friendlyName: input.friendlyName }),
    }),
    defineTool({
      name: "list_credential_public_key",
      description:
        "Retrieve a page of Public Key Credentials belonging to the account making the request.",
      method: "GET",
      path: "/v1/Credentials/PublicKeys",
      operationId: "ListCredentialPublicKey",
      inputSchema: listPublicKeySchema,
      execute: (input) => client.listCredentialPublicKey(input),
    }),
    defineTool({
      name: "create_credential_public_key",
      description: "Create a new Public Key Credential from a URL encoded public key.",
      method: "POST",
      path: "/v1/Credentials/PublicKeys",
      operationId: "CreateCredentialPublicKey",
      inputSchema: createPublicKeySchema,
      execute: (input) => client.createCredentialPublicKey(input),
    }),
    defineTool({
      name: "delete_credential_public_key",
      description: "Delete a Public Key Credential from the account by its SID.",
      method: "DELETE",
      path: "/v1/Credentials/PublicKeys/{Sid}",
      operationId: "DeleteCredentialPublicKey",
      inputSchema: sidParamsSchema,
      execute: (input) => client.deleteCredentialPublicKey(input.sid),
    }),
    defineTool({
      name: "fetch_credential_public_key",
      description: "Fetch the Public Key Credential identified by the provided Credential SID.",
      method: "GET",
      path: "/v1/Credentials/PublicKeys/{Sid}",
      operationId: "FetchCredentialPublicKey",
      inputSchema: sidParamsSchema,
      execute: (input) => client.fetchCredentialPublicKey(input.sid),
    }),
    defineTool({
      name: "update_credential_public_key",
      description: "Modify the friendly name of an existing Public Key Credential.",
      method: "POST",
      path: "/v1/Credentials/PublicKeys/{Sid}",
      operationId: "UpdateCredentialPublicKey",
      inputSchema: updatePublicKeySchema,
      execute: (input) =>
        client.updateCredentialPublicKey(input.sid, { friendlyName: input.friendlyName }),
    }),
    defineTool({
      name: "delete_safelist",
      description: "Remove a phone number from the SafeList.",
      method: "DELETE",
      path: "/v1/SafeList/Numbers",
      operationId: "DeleteSafelist",
      inputSchema: safeListParamsSchema,
      execute: (input) => client.deleteSafelist(input.phoneNumber),
    }),
    defineTool({
      name: "fetch_safelist",
      description: "Check whether a phone number exists in the SafeList.",
      method: "GET",
      path: "/v1/SafeList/Numbers",
      operationId: "FetchSafelist",
      inputSchema: safeListParamsSchema,
      execute: (input) => client.fetchSafelist(input.phoneNumber),
    }),
    defineTool({
      name: "create_safelist",
      description: "Add a new phone number to the SafeList.",
      method: "POST",
      path: "/v1/SafeList/Numbers",
      operationId: "CreateSafelist",
      inputSchema: safeListParamsSchema,
      execute: (input) => client.createSafelist(input.phoneNumber),
    }),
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
