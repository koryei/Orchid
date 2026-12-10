/**
 * Semantic MCP server for the Vonage (Nexmo) Account API 1.0.4.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { AccountClient } from "./client";
import { AccountClient as AccountClientImpl } from "./client";

/** Non-empty API key identifier. */
const apiKey = z.string().min(1).max(64);

/** Secret identifier (UUID). */
const secretId = z.string().min(1).max(64);

/** Webhook URL accepted by the configuration endpoint. */
const webhookUrl = z.string().max(2048);

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

/** Email sender registration arguments. */
export const registerSenderInputSchema = z
  .object({
    provider: z.literal("email"),
    value: z.string().min(3).max(320).email(),
    name: z.string().min(1).max(128).optional(),
    application_ids: z.array(z.string().min(1).max(64)).optional(),
  })
  .strict();

/** Account settings arguments. */
export const accountSettingsInputSchema = z
  .object({
    moCallBackUrl: webhookUrl.optional(),
    drCallBackUrl: webhookUrl.optional(),
  })
  .strict();

/** Top-up arguments. */
export const topUpInputSchema = z.object({ trx: z.string().min(1).max(128) }).strict();

/** Secret collection arguments. */
export const secretsInputSchema = z.object({ api_key: apiKey }).strict();

/** Create secret arguments. */
export const createSecretInputSchema = z
  .object({
    api_key: apiKey,
    secret: z
      .string()
      .min(8)
      .max(25)
      .regex(/[a-z]/, "must contain a lower case character")
      .regex(/[A-Z]/, "must contain an upper case character")
      .regex(/[0-9]/, "must contain a digit"),
  })
  .strict();

/** Single secret arguments. */
export const secretInputSchema = z.object({ api_key: apiKey, secret_id: secretId }).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: AccountClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "get_account_balance",
    description:
      "Retrieve the current balance of the Vonage API account in EUR, together with whether auto-reload is enabled.",
    method: "GET",
    path: "/account/get-balance",
    operationId: "getAccountBalance",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.getAccountBalance(),
  },
  {
    name: "register_sender",
    description:
      "Register an email sender address with an API key so it can be used with Verify V2, optionally binding extra Application IDs.",
    method: "POST",
    path: "/account/register-sender",
    operationId: "registerSender",
    inputSchema: registerSenderInputSchema,
    handler: async (client, args) => {
      const input = registerSenderInputSchema.parse(args);
      return client.registerSender(input);
    },
  },
  {
    name: "change_account_settings",
    description:
      "Update the default inbound SMS and delivery receipt webhook URLs of the account; the response returns the resulting settings.",
    method: "POST",
    path: "/account/settings",
    operationId: "changeAccountSettings",
    inputSchema: accountSettingsInputSchema,
    handler: async (client, args) => {
      const input = accountSettingsInputSchema.parse(args);
      return client.changeAccountSettings(input);
    },
  },
  {
    name: "top_up_account_balance",
    description:
      "Top up the account balance using a transaction reference from a previous auto-reload payment; auto-reload must be enabled.",
    method: "POST",
    path: "/account/top-up",
    operationId: "topUpAccountBalance",
    inputSchema: topUpInputSchema,
    handler: async (client, args) => {
      const input = topUpInputSchema.parse(args);
      return client.topUpAccountBalance(input);
    },
  },
  {
    name: "retrieve_api_secrets",
    description: "List every active API secret of the account, with its ID, creation timestamp and links.",
    method: "GET",
    path: "/accounts/{api_key}/secrets",
    operationId: "retrieveAPISecrets",
    inputSchema: secretsInputSchema,
    handler: async (client, args) => {
      const input = secretsInputSchema.parse(args);
      return client.retrieveAPISecrets(input.api_key);
    },
  },
  {
    name: "create_api_secret",
    description:
      "Create a new API secret for the account. The secret must be 8 to 25 characters with lower case, upper case and digit characters.",
    method: "POST",
    path: "/accounts/{api_key}/secrets",
    operationId: "createAPISecret",
    inputSchema: createSecretInputSchema,
    handler: async (client, args) => {
      const input = createSecretInputSchema.parse(args);
      return client.createAPISecret(input.api_key, { secret: input.secret });
    },
  },
  {
    name: "revoke_api_secret",
    description: "Revoke a single API secret of the account; the last remaining secret cannot be deleted.",
    method: "DELETE",
    path: "/accounts/{api_key}/secrets/{secret_id}",
    operationId: "revokeAPISecret",
    inputSchema: secretInputSchema,
    handler: async (client, args) => {
      const input = secretInputSchema.parse(args);
      await client.revokeAPISecret(input.api_key, input.secret_id);
      return { revoked: true };
    },
  },
  {
    name: "retrieve_api_secret",
    description: "Retrieve the metadata of one API secret of the account by its secret ID.",
    method: "GET",
    path: "/accounts/{api_key}/secrets/{secret_id}",
    operationId: "retrieveAPISecret",
    inputSchema: secretInputSchema,
    handler: async (client, args) => {
      const input = secretInputSchema.parse(args);
      return client.retrieveAPISecret(input.api_key, input.secret_id);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: AccountClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: AccountClient = new AccountClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
