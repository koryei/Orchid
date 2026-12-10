/**
 * Semantic MCP server for the AWS SSO (IAM Identity Center portal) API,
 * 2019-06-10.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  BEARER_HEADER,
  METHODS,
  SsoClient,
  endpointPath,
  type AccountIdType,
  type AccountInfo,
  type MaxResultType,
  type NextTokenType,
  type OperationId,
  type RoleCredentials,
  type RoleInfo,
} from "./client";

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12-digit identifier of the AWS account assigned to the user.");

const roleNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Friendly name of the role assigned to the user.");

const pageTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque page token returned by a previous truncated response.");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Number of items the client can request per page (1-100).");

const bearerTokenSchema = z
  .string()
  .min(1)
  .describe("Token issued by the IAM Identity Center OIDC CreateToken call.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsoClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SsoClient) => Promise<unknown>;
}

let sharedClient: SsoClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsoClient {
  if (sharedClient === null) {
    sharedClient = new SsoClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: METHODS[spec.name],
    path: endpointPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SsoClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Header override carrying a per-call bearer token. */
function bearerHeaders(token: string | undefined): Record<string, string> | undefined {
  return token === undefined ? undefined : { [BEARER_HEADER]: token };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetRoleCredentials",
    description:
      "Returns the STS short-term credentials for a role name that is assigned to the user in an AWS account.",
    inputSchema: z.object({
      roleName: roleNameSchema,
      accountId: accountIdSchema,
      bearerToken: bearerTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.getRoleCredentials(
        { roleName: input.roleName, accountId: input.accountId },
        { headers: bearerHeaders(input.bearerToken) }
      ),
  }),
  defineTool({
    name: "ListAccountRoles",
    description:
      "Lists every role that is assigned to the user for a given AWS account, with pagination.",
    inputSchema: z.object({
      accountId: accountIdSchema,
      next_token: pageTokenSchema.optional(),
      max_result: pageSizeSchema.optional(),
      maxResults: pageTokenSchema.optional(),
      nextToken: pageTokenSchema.optional(),
      bearerToken: bearerTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listAccountRoles(
        {
          accountId: input.accountId,
          next_token: input.next_token,
          max_result: input.max_result,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
        },
        { headers: bearerHeaders(input.bearerToken) }
      ),
  }),
  defineTool({
    name: "ListAccounts",
    description:
      "Lists all AWS accounts assigned to the user by the administrator, with pagination.",
    inputSchema: z.object({
      next_token: pageTokenSchema.optional(),
      max_result: pageSizeSchema.optional(),
      maxResults: pageTokenSchema.optional(),
      nextToken: pageTokenSchema.optional(),
      bearerToken: bearerTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listAccounts(
        {
          next_token: input.next_token,
          max_result: input.max_result,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
        },
        { headers: bearerHeaders(input.bearerToken) }
      ),
  }),
  defineTool({
    name: "Logout",
    description:
      "Removes the locally stored SSO token from the client cache and invalidates the server-side sign-in session.",
    inputSchema: z.object({ bearerToken: bearerTokenSchema.optional() }),
    handler: (input, client) => client.logout({ headers: bearerHeaders(input.bearerToken) }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: SsoClient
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

/** Account identifier type, re-exported for tool consumers. */
export type SsoAccountId = AccountIdType;
/** Account information type, re-exported for tool consumers. */
export type SsoAccountInfo = AccountInfo;
/** Page size type, re-exported for tool consumers. */
export type SsoMaxResults = MaxResultType;
/** Page token type, re-exported for tool consumers. */
export type SsoNextToken = NextTokenType;
/** Role credentials type, re-exported for tool consumers. */
export type SsoRoleCredentials = RoleCredentials;
/** Role information type, re-exported for tool consumers. */
export type SsoRoleInfo = RoleInfo;
