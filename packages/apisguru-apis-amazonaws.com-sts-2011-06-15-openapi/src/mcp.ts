/**
 * Semantic MCP server for AWS Security Token Service (STS).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  StsClient,
  type AssumeRoleParams,
  type AssumeRoleWithSamlParams,
  type AssumeRoleWithWebIdentityParams,
  type DecodeAuthorizationMessageParams,
  type GetAccessKeyInfoParams,
  type GetCallerIdentityParams,
  type GetFederationTokenParams,
  type GetSessionTokenParams,
} from "./client";

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^[\u0009\u000A\u000D\u0020-\u007E\u0085\u00A0-\uD7FF\uE000-\uFFFD]+$/)
  .describe("Amazon Resource Name (ARN), 20-2048 characters.");

const durationSecondsSchema = z
  .number()
  .int()
  .min(900)
  .max(43200)
  .optional()
  .describe("Session duration in seconds (900-43200).");

const federationDurationSecondsSchema = z
  .number()
  .int()
  .min(900)
  .max(129600)
  .optional()
  .describe("Session duration in seconds (900-129600).");

const policySchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Inline IAM session policy document as JSON, at most 2048 characters.");

const policyArnsSchema = z
  .array(z.object({ arn: z.string().min(1).optional().describe("ARN of a managed policy.") }))
  .max(10)
  .optional()
  .describe("Up to 10 managed policy ARNs used as session policies.");

const tagSchema = z.object({
  Key: z.string().min(1).max(128).describe("Session tag key."),
  Value: z.string().max(256).describe("Session tag value."),
});

const tagsSchema = z
  .array(tagSchema)
  .max(50)
  .optional()
  .describe("Up to 50 session tags passed to the session.");

const transitiveTagKeysSchema = z
  .array(z.string().min(1))
  .max(50)
  .optional()
  .describe("Session tag keys that persist across role chaining.");

const serialNumberSchema = z
  .string()
  .min(9)
  .max(256)
  .optional()
  .describe("Serial number or ARN of the MFA device.");

const tokenCodeSchema = z
  .string()
  .length(6)
  .regex(/^\d{6}$/)
  .optional()
  .describe("Six-digit one-time password from the MFA device.");

const assumeRoleShape = {
  RoleArn: arnSchema,
  RoleSessionName: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[\w+=,.@-]*$/)
    .describe("Identifier for the assumed role session."),
  PolicyArns: policyArnsSchema,
  Policy: policySchema,
  DurationSeconds: durationSecondsSchema,
  Tags: tagsSchema,
  TransitiveTagKeys: transitiveTagKeysSchema,
  ExternalId: z
    .string()
    .min(2)
    .max(1224)
    .regex(/^[\w+=,.@:/-]*$/)
    .optional()
    .describe("Unique identifier required by a cross-account role."),
  SerialNumber: serialNumberSchema,
  TokenCode: tokenCodeSchema,
  SourceIdentity: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[\w+=,.@-]*$/)
    .optional()
    .describe("Source identity associated with the role session."),
  ProvidedContexts: z
    .array(
      z.object({
        ProviderArn: z.string().min(1).optional().describe("Reserved for future use."),
        ContextAssertion: z.string().min(4).max(2048).optional().describe("Reserved for future use."),
      })
    )
    .max(5)
    .optional()
    .describe("Reserved context values, at most 5."),
};

const assumeRoleWithSamlShape = {
  RoleArn: arnSchema,
  PrincipalArn: arnSchema,
  SAMLAssertion: z
    .string()
    .min(4)
    .max(100000)
    .describe("Base64 encoded SAML authentication response from the IdP."),
  PolicyArns: policyArnsSchema,
  Policy: policySchema,
  DurationSeconds: durationSecondsSchema,
};

const assumeRoleWithWebIdentityShape = {
  RoleArn: arnSchema,
  RoleSessionName: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[\w+=,.@-]*$/)
    .describe("Identifier for the assumed role session."),
  WebIdentityToken: z
    .string()
    .min(4)
    .max(20000)
    .describe("OAuth 2.0 access token or OpenID Connect ID token from the identity provider."),
  ProviderId: z
    .string()
    .min(4)
    .max(2048)
    .optional()
    .describe("Host component of the OAuth 2.0 identity provider domain."),
  PolicyArns: policyArnsSchema,
  Policy: policySchema,
  DurationSeconds: durationSecondsSchema,
};

const decodeShape = {
  EncodedMessage: z
    .string()
    .min(1)
    .max(10240)
    .describe("Encoded authorization message returned with a denied response."),
};

const accessKeyShape = {
  AccessKeyId: z
    .string()
    .min(16)
    .max(128)
    .regex(/^[\w]*$/)
    .describe("Identifier of an access key."),
};

const federationTokenShape = {
  Name: z
    .string()
    .min(2)
    .max(32)
    .regex(/^[\w+=,.@-]*$/)
    .describe("Name of the federated user."),
  Policy: policySchema,
  PolicyArns: policyArnsSchema,
  DurationSeconds: federationDurationSecondsSchema,
  Tags: tagsSchema,
};

const sessionTokenShape = {
  DurationSeconds: federationDurationSecondsSchema,
  SerialNumber: serialNumberSchema,
  TokenCode: tokenCodeSchema,
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: StsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: StsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: StsClient) => Promise<unknown>;
}

let sharedClient: StsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): StsClient {
  if (sharedClient === null) {
    sharedClient = new StsClient();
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
    handler: (input: unknown, client?: StsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssumeRoleGet",
    description:
      "Assumes an IAM role via query parameters and returns temporary security credentials, the assumed role user and the packed policy size.",
    method: "GET",
    path: "/#Action=AssumeRole",
    inputSchema: z.object(assumeRoleShape),
    handler: (input, client) => client.assumeRole(input as AssumeRoleParams),
  }),
  defineTool({
    name: "AssumeRolePost",
    description:
      "Assumes an IAM role via an XML request body and returns temporary security credentials, the assumed role user and the packed policy size.",
    method: "POST",
    path: "/#Action=AssumeRole",
    inputSchema: z.object(assumeRoleShape),
    handler: (input, client) => client.assumeRolePost(input as AssumeRoleParams),
  }),
  defineTool({
    name: "AssumeRoleWithSAMLGet",
    description:
      "Exchanges a SAML assertion for temporary credentials via query parameters, returning the role user, subject and audience details.",
    method: "GET",
    path: "/#Action=AssumeRoleWithSAML",
    inputSchema: z.object(assumeRoleWithSamlShape),
    handler: (input, client) => client.assumeRoleWithSaml(input as AssumeRoleWithSamlParams),
  }),
  defineTool({
    name: "AssumeRoleWithSAMLPost",
    description:
      "Exchanges a SAML assertion for temporary credentials via an XML request body, returning the role user, subject and audience details.",
    method: "POST",
    path: "/#Action=AssumeRoleWithSAML",
    inputSchema: z.object(assumeRoleWithSamlShape),
    handler: (input, client) => client.assumeRoleWithSamlPost(input as AssumeRoleWithSamlParams),
  }),
  defineTool({
    name: "AssumeRoleWithWebIdentityGet",
    description:
      "Exchanges a web identity token for temporary credentials via query parameters, returning the provider, audience and token subject.",
    method: "GET",
    path: "/#Action=AssumeRoleWithWebIdentity",
    inputSchema: z.object(assumeRoleWithWebIdentityShape),
    handler: (input, client) =>
      client.assumeRoleWithWebIdentity(input as AssumeRoleWithWebIdentityParams),
  }),
  defineTool({
    name: "AssumeRoleWithWebIdentityPost",
    description:
      "Exchanges a web identity token for temporary credentials via an XML request body, returning the provider, audience and token subject.",
    method: "POST",
    path: "/#Action=AssumeRoleWithWebIdentity",
    inputSchema: z.object(assumeRoleWithWebIdentityShape),
    handler: (input, client) =>
      client.assumeRoleWithWebIdentityPost(input as AssumeRoleWithWebIdentityParams),
  }),
  defineTool({
    name: "DecodeAuthorizationMessageGet",
    description:
      "Decodes an encoded authorization message from a denied request via query parameters into readable JSON.",
    method: "GET",
    path: "/#Action=DecodeAuthorizationMessage",
    inputSchema: z.object(decodeShape),
    handler: (input, client) =>
      client.decodeAuthorizationMessage(input as DecodeAuthorizationMessageParams),
  }),
  defineTool({
    name: "DecodeAuthorizationMessagePost",
    description:
      "Decodes an encoded authorization message from a denied request via an XML request body into readable JSON.",
    method: "POST",
    path: "/#Action=DecodeAuthorizationMessage",
    inputSchema: z.object(decodeShape),
    handler: (input, client) =>
      client.decodeAuthorizationMessagePost(input as DecodeAuthorizationMessageParams),
  }),
  defineTool({
    name: "GetAccessKeyInfoGet",
    description: "Returns the account identifier that owns an access key ID, via query parameters.",
    method: "GET",
    path: "/#Action=GetAccessKeyInfo",
    inputSchema: z.object(accessKeyShape),
    handler: (input, client) => client.getAccessKeyInfo(input as GetAccessKeyInfoParams),
  }),
  defineTool({
    name: "GetAccessKeyInfoPost",
    description: "Returns the account identifier that owns an access key ID, via an XML request body.",
    method: "POST",
    path: "/#Action=GetAccessKeyInfo",
    inputSchema: z.object(accessKeyShape),
    handler: (input, client) => client.getAccessKeyInfoPost(input as GetAccessKeyInfoParams),
  }),
  defineTool({
    name: "GetCallerIdentityGet",
    description:
      "Returns the user ID, account and ARN of the caller making the request, via query parameters.",
    method: "GET",
    path: "/#Action=GetCallerIdentity",
    inputSchema: z.object({}),
    handler: (input, client) => client.getCallerIdentity(input as GetCallerIdentityParams),
  }),
  defineTool({
    name: "GetCallerIdentityPost",
    description:
      "Returns the user ID, account and ARN of the caller making the request, via an XML request body.",
    method: "POST",
    path: "/#Action=GetCallerIdentity",
    inputSchema: z.object({}),
    handler: (input, client) => client.getCallerIdentityPost(input as GetCallerIdentityParams),
  }),
  defineTool({
    name: "GetFederationTokenGet",
    description:
      "Returns temporary credentials for a federated user via query parameters, including the federated user identifiers.",
    method: "GET",
    path: "/#Action=GetFederationToken",
    inputSchema: z.object(federationTokenShape),
    handler: (input, client) => client.getFederationToken(input as GetFederationTokenParams),
  }),
  defineTool({
    name: "GetFederationTokenPost",
    description:
      "Returns temporary credentials for a federated user via an XML request body, including the federated user identifiers.",
    method: "POST",
    path: "/#Action=GetFederationToken",
    inputSchema: z.object(federationTokenShape),
    handler: (input, client) => client.getFederationTokenPost(input as GetFederationTokenParams),
  }),
  defineTool({
    name: "GetSessionTokenGet",
    description:
      "Returns temporary credentials for an IAM user or account, optionally with MFA, via query parameters.",
    method: "GET",
    path: "/#Action=GetSessionToken",
    inputSchema: z.object(sessionTokenShape),
    handler: (input, client) => client.getSessionToken(input as GetSessionTokenParams),
  }),
  defineTool({
    name: "GetSessionTokenPost",
    description:
      "Returns temporary credentials for an IAM user or account, optionally with MFA, via an XML request body.",
    method: "POST",
    path: "/#Action=GetSessionToken",
    inputSchema: z.object(sessionTokenShape),
    handler: (input, client) => client.getSessionTokenPost(input as GetSessionTokenParams),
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
  client?: StsClient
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
