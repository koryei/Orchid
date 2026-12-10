import { z } from "zod";
import { ApiError, CognitoIdentityClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cognito Identity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi";
const SERVER_VERSION = "2014-06-30";

const identityPoolIdSchema = z
  .string()
  .regex(/^[\w-]+:[0-9a-f-]+$/)
  .min(1)
  .max(55)
  .describe("An identity pool ID in the format REGION:GUID");

const identityIdSchema = z
  .string()
  .regex(/^[\w-]+:[0-9a-f-]+$/)
  .min(1)
  .max(55)
  .describe("A unique identity identifier in the format REGION:GUID");

const identityPoolNameSchema = z
  .string()
  .regex(/^[\w\s+=,.@-]+$/)
  .min(1)
  .max(128)
  .describe("A name for the identity pool that you provide");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name of the target Cognito Identity resource");

const developerProviderNameSchema = z
  .string()
  .regex(/^[\w._-]+$/)
  .min(1)
  .max(128)
  .describe('The "domain" by which Cognito refers to your users');

const developerUserIdentifierSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("A unique ID issued by your backend authentication process");

const providerNameSchema = z.string().min(1).max(128).describe("Identity provider name");

const loginsMapSchema = z
  .record(z.string().min(1).max(128), z.string().min(1).max(50000))
  .refine((value) => Object.keys(value).length <= 10, {
    message: "at most 10 login providers are allowed",
  })
  .describe("Map of provider names to provider tokens");

const tagsMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .describe("Tags assigned to the identity pool");

const principalTagsSchema = z
  .record(z.string().min(1).max(128), z.string().min(1).max(256))
  .refine((value) => Object.keys(value).length <= 50, {
    message: "at most 50 principal tags are allowed",
  })
  .describe("Principal tags referencing user attributes in IAM policies");

const cognitoIdentityProviderSchema = z
  .object({
    ProviderName: z
      .string()
      .regex(/^[\w._:/-]+$/)
      .min(1)
      .max(128)
      .optional()
      .describe("The provider name for an Amazon Cognito user pool"),
    ClientId: z
      .string()
      .regex(/^[\w_]+$/)
      .min(1)
      .max(128)
      .optional()
      .describe("The client ID for the Amazon Cognito user pool"),
    ServerSideTokenCheck: z
      .boolean()
      .optional()
      .describe("TRUE if server-side token validation is enabled"),
  })
  .strict();

const mappingRuleSchema = z
  .object({
    Claim: z.string().min(1).max(64).describe("The claim name that must be present in the token"),
    MatchType: z.enum(["Equals", "Contains", "StartsWith", "NotEqual"]),
    Value: z.string().min(1).max(128).describe("A brief string that the claim must match"),
    RoleARN: arnSchema,
  })
  .strict();

const roleMappingSchema = z
  .object({
    Type: z.enum(["Token", "Rules"]).describe("The role mapping type"),
    AmbiguousRoleResolution: z.enum(["AuthenticatedRole", "Deny"]).optional(),
    RulesConfiguration: z
      .object({
        Rules: z.array(mappingRuleSchema).min(1).max(400),
      })
      .strict()
      .optional(),
  })
  .strict();

const rolesMapSchema = z
  .record(z.enum(["authenticated", "unauthenticated"]), arnSchema)
  .describe('Map of "authenticated"/"unauthenticated" to role ARN');

const roleMappingsSchema = z
  .record(z.string().min(1).max(128), roleMappingSchema)
  .refine((value) => Object.keys(value).length <= 10, {
    message: "at most 10 role mappings are allowed",
  });

const identityPoolShape = {
  IdentityPoolId: identityPoolIdSchema,
  IdentityPoolName: identityPoolNameSchema,
  AllowUnauthenticatedIdentities: z
    .boolean()
    .describe("TRUE if the identity pool supports unauthenticated logins"),
  AllowClassicFlow: z.boolean().optional().describe("Enables the Basic (Classic) flow"),
  SupportedLoginProviders: z
    .record(z.string().min(1).max(128))
    .refine((value) => Object.keys(value).length <= 10, {
      message: "at most 10 login providers are allowed",
    })
    .optional()
    .describe("Optional key:value pairs mapping provider names to app IDs"),
  DeveloperProviderName: developerProviderNameSchema.optional(),
  OpenIdConnectProviderARNs: z.array(arnSchema).optional(),
  CognitoIdentityProviders: z.array(cognitoIdentityProviderSchema).optional(),
  SamlProviderARNs: z.array(arnSchema).optional(),
  IdentityPoolTags: tagsMapSchema.optional(),
};

const identityPoolSchema = z.object(identityPoolShape).strict();
const createIdentityPoolInputSchema = z
  .object({
    ...identityPoolShape,
    IdentityPoolId: identityPoolIdSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function define<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(
            parsed.error.issues
              .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
              .join("; ")
          )
        );
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=AWSCognitoIdentityService.${operationId}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CognitoIdentityClient): readonly McpTool[] {
  return [
    define({
      name: "create_identity_pool",
      description: "Create a new identity pool and return it (CreateIdentityPool).",
      method: "POST",
      path: targetPath("CreateIdentityPool"),
      operationId: "CreateIdentityPool",
      schema: createIdentityPoolInputSchema,
      execute: (p) => client.createIdentityPool(p),
    }),
    define({
      name: "delete_identities",
      description: "Delete 1-60 identities from a pool (DeleteIdentities).",
      method: "POST",
      path: targetPath("DeleteIdentities"),
      operationId: "DeleteIdentities",
      schema: z
        .object({ IdentityIdsToDelete: z.array(identityIdSchema).min(1).max(60) })
        .strict(),
      execute: (p) => client.deleteIdentities(p),
    }),
    define({
      name: "delete_identity_pool",
      description: "Delete an identity pool (DeleteIdentityPool).",
      method: "POST",
      path: targetPath("DeleteIdentityPool"),
      operationId: "DeleteIdentityPool",
      schema: z.object({ IdentityPoolId: identityPoolIdSchema }).strict(),
      execute: (p) => client.deleteIdentityPool(p),
    }),
    define({
      name: "describe_identity",
      description: "Return metadata about one identity (DescribeIdentity).",
      method: "POST",
      path: targetPath("DescribeIdentity"),
      operationId: "DescribeIdentity",
      schema: z.object({ IdentityId: identityIdSchema }).strict(),
      execute: (p) => client.describeIdentity(p),
    }),
    define({
      name: "describe_identity_pool",
      description: "Return details about an identity pool (DescribeIdentityPool).",
      method: "POST",
      path: targetPath("DescribeIdentityPool"),
      operationId: "DescribeIdentityPool",
      schema: z.object({ IdentityPoolId: identityPoolIdSchema }).strict(),
      execute: (p) => client.describeIdentityPool(p),
    }),
    define({
      name: "get_credentials_for_identity",
      description: "Return temporary AWS credentials for an identity (GetCredentialsForIdentity).",
      method: "POST",
      path: targetPath("GetCredentialsForIdentity"),
      operationId: "GetCredentialsForIdentity",
      schema: z
        .object({
          IdentityId: identityIdSchema,
          Logins: loginsMapSchema.optional(),
          CustomRoleArn: arnSchema.optional(),
        })
        .strict(),
      execute: (p) => client.getCredentialsForIdentity(p),
    }),
    define({
      name: "get_id",
      description: "Generate or retrieve a Cognito identity ID (GetId).",
      method: "POST",
      path: targetPath("GetId"),
      operationId: "GetId",
      schema: z
        .object({
          AccountId: z
            .string()
            .regex(/^\d+$/)
            .min(1)
            .max(15)
            .optional()
            .describe("A standard AWS account ID"),
          IdentityPoolId: identityPoolIdSchema,
          Logins: loginsMapSchema.optional(),
        })
        .strict(),
      execute: (p) => client.getId(p),
    }),
    define({
      name: "get_identity_pool_roles",
      description: "Return the roles configured for an identity pool (GetIdentityPoolRoles).",
      method: "POST",
      path: targetPath("GetIdentityPoolRoles"),
      operationId: "GetIdentityPoolRoles",
      schema: z.object({ IdentityPoolId: identityPoolIdSchema }).strict(),
      execute: (p) => client.getIdentityPoolRoles(p),
    }),
    define({
      name: "get_open_id_token",
      description: "Return an OpenID token for a Cognito ID (GetOpenIdToken).",
      method: "POST",
      path: targetPath("GetOpenIdToken"),
      operationId: "GetOpenIdToken",
      schema: z
        .object({ IdentityId: identityIdSchema, Logins: loginsMapSchema.optional() })
        .strict(),
      execute: (p) => client.getOpenIdToken(p),
    }),
    define({
      name: "get_open_id_token_for_developer_identity",
      description: "Register or retrieve an identity and OIDC token for a developer user.",
      method: "POST",
      path: targetPath("GetOpenIdTokenForDeveloperIdentity"),
      operationId: "GetOpenIdTokenForDeveloperIdentity",
      schema: z
        .object({
          IdentityPoolId: identityPoolIdSchema,
          IdentityId: identityIdSchema.optional(),
          Logins: loginsMapSchema,
          PrincipalTags: principalTagsSchema.optional(),
          TokenDuration: z.number().int().min(1).max(86400).optional(),
        })
        .strict(),
      execute: (p) => client.getOpenIdTokenForDeveloperIdentity(p),
    }),
    define({
      name: "get_principal_tag_attribute_map",
      description: "List mappings between PrincipalTags and user attributes.",
      method: "POST",
      path: targetPath("GetPrincipalTagAttributeMap"),
      operationId: "GetPrincipalTagAttributeMap",
      schema: z
        .object({ IdentityPoolId: identityPoolIdSchema, IdentityProviderName: providerNameSchema })
        .strict(),
      execute: (p) => client.getPrincipalTagAttributeMap(p),
    }),
    define({
      name: "list_identities",
      description: "List the identities in an identity pool (ListIdentities).",
      method: "POST",
      path: targetPath("ListIdentities"),
      operationId: "ListIdentities",
      schema: z
        .object({
          IdentityPoolId: identityPoolIdSchema,
          MaxResults: z.number().int().min(1).max(60),
          NextToken: z.string().regex(/^\S+$/).min(1).max(65535).optional(),
          HideDisabled: z.boolean().optional(),
        })
        .strict(),
      execute: (p) => client.listIdentities(p),
    }),
    define({
      name: "list_identity_pools",
      description: "List all identity pools registered for the account (ListIdentityPools).",
      method: "POST",
      path: targetPath("ListIdentityPools"),
      operationId: "ListIdentityPools",
      schema: z
        .object({
          MaxResults: z.number().int().min(1).max(60),
          NextToken: z.string().regex(/^\S+$/).min(1).max(65535).optional(),
        })
        .strict(),
      execute: (p) => client.listIdentityPools(p),
    }),
    define({
      name: "list_tags_for_resource",
      description: "List tags assigned to an identity pool (ListTagsForResource).",
      method: "POST",
      path: targetPath("ListTagsForResource"),
      operationId: "ListTagsForResource",
      schema: z.object({ ResourceArn: arnSchema }).strict(),
      execute: (p) => client.listTagsForResource(p),
    }),
    define({
      name: "lookup_developer_identity",
      description: "Look up an identity ID or developer user identifiers (LookupDeveloperIdentity).",
      method: "POST",
      path: targetPath("LookupDeveloperIdentity"),
      operationId: "LookupDeveloperIdentity",
      schema: z
        .object({
          IdentityPoolId: identityPoolIdSchema,
          IdentityId: identityIdSchema.optional(),
          DeveloperUserIdentifier: developerUserIdentifierSchema.optional(),
          MaxResults: z.number().int().min(1).max(60).optional(),
          NextToken: z.string().regex(/^\S+$/).min(1).max(65535).optional(),
        })
        .strict(),
      execute: (p) => client.lookupDeveloperIdentity(p),
    }),
    define({
      name: "merge_developer_identities",
      description: "Merge two developer-authenticated identities (MergeDeveloperIdentities).",
      method: "POST",
      path: targetPath("MergeDeveloperIdentities"),
      operationId: "MergeDeveloperIdentities",
      schema: z
        .object({
          SourceUserIdentifier: developerUserIdentifierSchema,
          DestinationUserIdentifier: developerUserIdentifierSchema,
          DeveloperProviderName: developerProviderNameSchema,
          IdentityPoolId: identityPoolIdSchema,
        })
        .strict(),
      execute: (p) => client.mergeDeveloperIdentities(p),
    }),
    define({
      name: "set_identity_pool_roles",
      description: "Set the roles used by GetCredentialsForIdentity (SetIdentityPoolRoles).",
      method: "POST",
      path: targetPath("SetIdentityPoolRoles"),
      operationId: "SetIdentityPoolRoles",
      schema: z
        .object({
          IdentityPoolId: identityPoolIdSchema,
          Roles: rolesMapSchema,
          RoleMappings: roleMappingsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.setIdentityPoolRoles(p),
    }),
    define({
      name: "set_principal_tag_attribute_map",
      description: "Set default or custom attribute mappings for a provider.",
      method: "POST",
      path: targetPath("SetPrincipalTagAttributeMap"),
      operationId: "SetPrincipalTagAttributeMap",
      schema: z
        .object({
          IdentityPoolId: identityPoolIdSchema,
          IdentityProviderName: providerNameSchema,
          UseDefaults: z.boolean().optional(),
          PrincipalTags: principalTagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.setPrincipalTagAttributeMap(p),
    }),
    define({
      name: "tag_resource",
      description: "Assign tags to an identity pool (TagResource).",
      method: "POST",
      path: targetPath("TagResource"),
      operationId: "TagResource",
      schema: z.object({ ResourceArn: arnSchema, Tags: tagsMapSchema }).strict(),
      execute: (p) => client.tagResource(p),
    }),
    define({
      name: "unlink_developer_identity",
      description: "Unlink a developer user identifier from an identity (UnlinkDeveloperIdentity).",
      method: "POST",
      path: targetPath("UnlinkDeveloperIdentity"),
      operationId: "UnlinkDeveloperIdentity",
      schema: z
        .object({
          IdentityId: identityIdSchema,
          IdentityPoolId: identityPoolIdSchema,
          DeveloperProviderName: developerProviderNameSchema,
          DeveloperUserIdentifier: developerUserIdentifierSchema,
        })
        .strict(),
      execute: (p) => client.unlinkDeveloperIdentity(p),
    }),
    define({
      name: "unlink_identity",
      description: "Unlink federated logins from an identity (UnlinkIdentity).",
      method: "POST",
      path: targetPath("UnlinkIdentity"),
      operationId: "UnlinkIdentity",
      schema: z
        .object({
          IdentityId: identityIdSchema,
          Logins: loginsMapSchema,
          LoginsToRemove: z.array(providerNameSchema).min(1),
        })
        .strict(),
      execute: (p) => client.unlinkIdentity(p),
    }),
    define({
      name: "untag_resource",
      description: "Remove tags from an identity pool (UntagResource).",
      method: "POST",
      path: targetPath("UntagResource"),
      operationId: "UntagResource",
      schema: z
        .object({
          ResourceArn: arnSchema,
          TagKeys: z.array(z.string().min(1).max(128)).min(1),
        })
        .strict(),
      execute: (p) => client.untagResource(p),
    }),
    define({
      name: "update_identity_pool",
      description: "Update an existing identity pool (UpdateIdentityPool).",
      method: "POST",
      path: targetPath("UpdateIdentityPool"),
      operationId: "UpdateIdentityPool",
      schema: identityPoolSchema,
      execute: (p) => client.updateIdentityPool(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CognitoIdentityClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CognitoIdentityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CognitoIdentityClient());

export type { ClientOptions };
