/**
 * Semantic MCP server for the AWS SSO OIDC API (2019-06-10).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  SsoOidcClient,
  OPERATION_PATHS,
  type CreateTokenRequest,
  type GrantType,
  type JsonObject,
  type OperationId,
  type RegisterClientRequest,
  type Scope,
  type StartDeviceAuthorizationRequest,
} from "./client";

const clientIdSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Unique identifier of a client, from the persisted RegisterClient result.");

const clientSecretSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Secret generated for the client, from the persisted RegisterClient result.");

const scopesSchema = z
  .array(
    z
      .string()
      .min(1)
      .max(256)
      .describe("Scope name defined by the client, e.g. sso:account:access.")
  )
  .min(0)
  .max(64)
  .describe("List of scopes restricting the permissions granted with the access token.");

const grantTypeSchema = z
  .string()
  .min(1)
  .max(256)
  .describe(
    "Grant type: urn:ietf:params:oauth:grant-type:device_code, authorization_code or refresh_token."
  );

const deviceCodeSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Short-lived device code from StartDeviceAuthorization, used with the device grant.");

const authCodeSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Authorization code received from the authorization service.");

const refreshTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Token used to obtain a new access token once the current one expires.");

const redirectUriSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Location of the application that receives the authorization code.");

const startUrlSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("URL of the AWS access portal, e.g. https://example.awsapps.com/start.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsoOidcClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SsoOidcClient) => Promise<unknown>;
}

let sharedClient: SsoOidcClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsoOidcClient {
  if (sharedClient === null) {
    sharedClient = new SsoOidcClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: OPERATION_PATHS[spec.name],
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SsoOidcClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateToken",
    description:
      "Creates and returns an access token for the authorized client, used to fetch short-term credentials for the assigned roles.",
    inputSchema: z.object({
      clientId: clientIdSchema,
      clientSecret: clientSecretSchema,
      grantType: grantTypeSchema,
      deviceCode: deviceCodeSchema.optional(),
      code: authCodeSchema.optional(),
      refreshToken: refreshTokenSchema.optional(),
      scope: scopesSchema.optional(),
      redirectUri: redirectUriSchema.optional(),
    }),
    handler: (input, client) => client.createToken(input),
  }),
  defineTool({
    name: "RegisterClient",
    description:
      "Registers a client with IAM Identity Center so it can initiate device authorization; persist the result for reuse.",
    inputSchema: z.object({
      clientName: z
        .string()
        .min(1)
        .max(256)
        .describe("Friendly name of the client."),
      clientType: z
        .string()
        .min(1)
        .max(256)
        .describe("Type of client; the service supports only public."),
      scopes: scopesSchema.optional(),
    }),
    handler: (input, client) => client.registerClient(input),
  }),
  defineTool({
    name: "StartDeviceAuthorization",
    description:
      "Initiates device authorization by requesting a pair of verification codes from the authorization service.",
    inputSchema: z.object({
      clientId: clientIdSchema,
      clientSecret: clientSecretSchema,
      startUrl: startUrlSchema,
    }),
    handler: (input, client) => client.startDeviceAuthorization(input),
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
  client?: SsoOidcClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Token creation payload, re-exported for tool consumers. */
export type SsoOidcCreateTokenRequest = CreateTokenRequest;
/** Client registration payload, re-exported for tool consumers. */
export type SsoOidcRegisterClientRequest = RegisterClientRequest;
/** Device authorization payload, re-exported for tool consumers. */
export type SsoOidcStartDeviceAuthorizationRequest = StartDeviceAuthorizationRequest;
/** Grant type alias, re-exported for tool consumers. */
export type SsoOidcGrantType = GrantType;
/** Scope alias, re-exported for tool consumers. */
export type SsoOidcScope = Scope;
