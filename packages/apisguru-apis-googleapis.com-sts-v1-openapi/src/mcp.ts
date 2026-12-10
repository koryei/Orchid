/**
 * Semantic MCP server for the Google Security Token Service API (v1).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { StsClient } from "./client";
import { StsClient as StsClientImpl } from "./client";

/** Google API system parameters shared by every operation. */
export const globalParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional(),
    accessToken: z.string().optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauthToken: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().max(40).optional(),
    uploadProtocol: z.string().optional(),
    uploadType: z.string().optional(),
  })
  .strict();

/** A Google CEL expression. */
export const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

/** Access boundary rule schema. */
export const accessBoundaryRuleSchema = z
  .object({
    availabilityCondition: exprSchema.optional(),
    availablePermissions: z.array(z.string()).optional(),
    availableResource: z.string().optional(),
  })
  .strict();

/** Access boundary schema. */
export const accessBoundarySchema = z
  .object({
    accessBoundaryRules: z.array(accessBoundaryRuleSchema).max(10).optional(),
  })
  .strict();

/** Options schema for `sts.token`. */
export const optionsSchema = z
  .object({
    accessBoundary: accessBoundarySchema.optional(),
    audiences: z.array(z.string().max(262)).max(5).optional(),
    userProject: z.string().max(32).optional(),
  })
  .strict();

/** Input schema for `sts.introspect`. */
export const introspectInputSchema = z
  .object({
    body: z
      .object({
        token: z.string().optional(),
        tokenTypeHint: z.string().optional(),
      })
      .strict()
      .optional(),
    global: globalParamsSchema.optional(),
  })
  .strict();

/** Input schema for `sts.oauthtoken`. */
export const oauthTokenInputSchema = z
  .object({
    body: z
      .object({
        clientId: z.string().optional(),
        code: z.string().optional(),
        codeVerifier: z.string().optional(),
        grantType: z.string().optional(),
        redirectUri: z.string().optional(),
        refreshToken: z.string().optional(),
        scope: z.string().optional(),
      })
      .strict()
      .optional(),
    global: globalParamsSchema.optional(),
  })
  .strict();

/** Input schema for `sts.token`. */
export const exchangeTokenInputSchema = z
  .object({
    body: z
      .object({
        audience: z.string().optional(),
        grantType: z.string().optional(),
        options: z.union([z.string().max(4096), optionsSchema]).optional(),
        requestedTokenType: z.string().optional(),
        scope: z.string().optional(),
        subjectToken: z.string().optional(),
        subjectTokenType: z.string().optional(),
      })
      .strict()
      .optional(),
    global: globalParamsSchema.optional(),
  })
  .strict();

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
  readonly handler: (client: StsClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "sts_introspect",
    description:
      "Gets information about a Google OAuth 2.0 access token issued by the Google Cloud Security Token Service API: whether it is active, its issuer, subject, client, scopes and timestamps.",
    method: "POST",
    path: "/v1/introspect",
    operationId: "sts.introspect",
    inputSchema: introspectInputSchema,
    handler: async (client, args) => {
      const input = introspectInputSchema.parse(args);
      return client.introspectToken(input.body ?? {}, { global: input.global });
    },
  },
  {
    name: "sts_oauthtoken",
    description:
      "Exchanges a workforce identity federation authorization code for a Google OAuth 2.0 access token, or refreshes an access token with a refresh token (grantType authorization_code or refresh_token).",
    method: "POST",
    path: "/v1/oauthtoken",
    operationId: "sts.oauthtoken",
    inputSchema: oauthTokenInputSchema,
    handler: async (client, args) => {
      const input = oauthTokenInputSchema.parse(args);
      return client.exchangeOauthToken(input.body ?? {}, { global: input.global });
    },
  },
  {
    name: "sts_token",
    description:
      "Exchanges an external credential (OIDC JWT, AWS GetCallerIdentity token, SAML assertion or Google access token) for a Google OAuth 2.0 access token, optionally applying a Credential Access Boundary.",
    method: "POST",
    path: "/v1/token",
    operationId: "sts.token",
    inputSchema: exchangeTokenInputSchema,
    handler: async (client, args) => {
      const input = exchangeTokenInputSchema.parse(args);
      const body = input.body ?? {};
      const options =
        body.options === undefined || typeof body.options === "string"
          ? body.options
          : JSON.stringify(body.options);
      return client.exchangeToken({ ...body, options }, { global: input.global });
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: StsClient, name: string, args: unknown): Promise<unknown> {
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
export function createMcpServer(client: StsClient = new StsClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
