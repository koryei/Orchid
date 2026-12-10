/**
 * Semantic MCP (Model Context Protocol) server surface for the HubSpot OAuth v1 API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link AuthClient}.
 */
import { z } from "zod";
import { AuthClient } from "./client";

/** A single MCP tool exposing one OAuth operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AuthClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AuthClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AuthClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Opaque OAuth token string used as a path parameter. */
const tokenParam = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[A-Za-z0-9._~+/=-]+$/, "Token must be an opaque URL-safe OAuth token")
  .describe("Opaque OAuth access or refresh token");

/** Form body accepted by the token exchange endpoint. */
const tokenRequestSchema = z
  .object({
    client_id: z.string().min(1).optional().describe("OAuth app client identifier"),
    client_secret: z.string().min(1).optional().describe("OAuth app client secret"),
    code: z.string().min(1).optional().describe("Authorization code for the authorization_code grant"),
    grant_type: z
      .enum(["authorization_code", "refresh_token"])
      .optional()
      .describe("Grant type being exercised"),
    redirect_uri: z.string().url().optional().describe("Redirect URI registered on the OAuth app"),
    refresh_token: z.string().min(1).optional().describe("Refresh token for the refresh_token grant"),
  })
  .strict()
  .refine((value) => value.grant_type !== "authorization_code" || value.code !== undefined, {
    message: "code is required for the authorization_code grant",
    path: ["code"],
  })
  .refine((value) => value.grant_type !== "refresh_token" || value.refresh_token !== undefined, {
    message: "refresh_token is required for the refresh_token grant",
    path: ["refresh_token"],
  });

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_access_token_info",
    description: "Introspects an OAuth access token, returning its hub, scopes, user and expiry.",
    method: "GET",
    path: "/oauth/v1/access-tokens/{token}",
    inputSchema: z.object({ token: tokenParam }).strict(),
    handler: (input, client) => client.getAccessToken(input.token),
  }),
  defineTool({
    name: "get_refresh_token_info",
    description: "Introspects an OAuth refresh token, returning its client, hub, scopes and user.",
    method: "GET",
    path: "/oauth/v1/refresh-tokens/{token}",
    inputSchema: z.object({ token: tokenParam }).strict(),
    handler: (input, client) => client.getRefreshToken(input.token),
  }),
  defineTool({
    name: "archive_refresh_token",
    description: "Archives (revokes) an OAuth refresh token so it can no longer be exchanged.",
    method: "DELETE",
    path: "/oauth/v1/refresh-tokens/{token}",
    inputSchema: z.object({ token: tokenParam }).strict(),
    handler: (input, client) => client.deleteRefreshToken(input.token),
  }),
  defineTool({
    name: "create_token",
    description: "Exchanges an authorization code or refresh token for a new access token.",
    method: "POST",
    path: "/oauth/v1/token",
    inputSchema: z.object({ body: tokenRequestSchema }).strict(),
    handler: (input, client) => client.createToken(input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AuthClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
