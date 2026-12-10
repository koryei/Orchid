import { z } from "zod";
import { ApiError, IdentityToolkitClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Identity Toolkit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-identitytoolkit-v2-openapi";
const SERVER_VERSION = "v2";

/** System query parameters shared by every Identity Toolkit operation. */
const systemFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key that identifies the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side applications."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
};

const jsonBody = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body forwarded verbatim to the API.");

/** Google resource names legitimately contain slashes, but never traversal or control characters. */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^(?!.*\.\.)[^\\\u0000-\u001f]+$/, "Resource name must not contain traversal or control characters")
  .describe("Resource name, e.g. projects/my-project/tenants/default");

const pageSize = z.number().int().nonnegative().optional().describe("Maximum number of items to return.");
const pageToken = z.string().optional().describe("Token from a previous List request.");

const bodySchema = z.object({ ...systemFields, body: jsonBody }).strict();
const listIdpsSchema = z.object({ ...systemFields, pageSize, pageToken }).strict();
const passwordPolicySchema = z.object({ ...systemFields, tenantId: z.string().optional().describe("Tenant id.") }).strict();
const recaptchaSchema = z
  .object({
    ...systemFields,
    clientType: z
      .enum(["CLIENT_TYPE_UNSPECIFIED", "CLIENT_TYPE_WEB", "CLIENT_TYPE_ANDROID", "CLIENT_TYPE_IOS"])
      .optional()
      .describe("Client platform type."),
    tenantId: z.string().optional().describe("Tenant id."),
    version: z
      .enum(["RECAPTCHA_VERSION_UNSPECIFIED", "RECAPTCHA_ENTERPRISE"])
      .optional()
      .describe("The reCAPTCHA version."),
  })
  .strict();
const nameSchema = z.object({ ...systemFields, name: resourceName }).strict();
const patchNameSchema = z
  .object({
    ...systemFields,
    name: resourceName,
    updateMask: z.string().optional().describe("Field mask of the fields to update."),
    body: jsonBody,
  })
  .strict();
const listChildrenSchema = z.object({ ...systemFields, parent: resourceName, pageSize, pageToken }).strict();
const createDefaultIdpSchema = z
  .object({
    ...systemFields,
    parent: resourceName,
    idpId: z.string().optional().describe("The id of the IdP to create a config for."),
    body: jsonBody,
  })
  .strict();
const createSamlSchema = z
  .object({
    ...systemFields,
    parent: resourceName,
    inboundSamlConfigId: z.string().optional().describe("The id to use for this config."),
    body: jsonBody,
  })
  .strict();
const createOauthSchema = z
  .object({
    ...systemFields,
    parent: resourceName,
    oauthIdpConfigId: z.string().optional().describe("The id to use for this config."),
    body: jsonBody,
  })
  .strict();
const tenantsSchema = z.object({ ...systemFields, parent: resourceName, pageSize, pageToken, body: jsonBody }).strict();
const initializeAuthSchema = z
  .object({ ...systemFields, project: resourceName, body: jsonBody })
  .strict();
const iamSchema = z.object({ ...systemFields, resource: resourceName, body: jsonBody }).strict();

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: IdentityToolkitClient, input: z.infer<Schema>) => Promise<JsonObject>;
}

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

function buildTool<Schema extends z.ZodTypeAny>(
  spec: ToolSpec<Schema>,
  client: IdentityToolkitClient
): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: IdentityToolkitClient): readonly McpTool[] {
  return [
    buildTool(
      {
        name: "accounts_mfa_enrollment_finalize",
        description: "Finishes enrolling a second factor for the user.",
        method: "POST",
        path: "/v2/accounts/mfaEnrollment:finalize",
        operationId: "identitytoolkit.accounts.mfaEnrollment.finalize",
        inputSchema: bodySchema,
        execute: (c, p) => c.finalizeMfaEnrollment(p),
      },
      client
    ),
    buildTool(
      {
        name: "accounts_mfa_enrollment_start",
        description: "Step one of the MFA enrollment process; sends the verification code.",
        method: "POST",
        path: "/v2/accounts/mfaEnrollment:start",
        operationId: "identitytoolkit.accounts.mfaEnrollment.start",
        inputSchema: bodySchema,
        execute: (c, p) => c.startMfaEnrollment(p),
      },
      client
    ),
    buildTool(
      {
        name: "accounts_mfa_enrollment_withdraw",
        description: "Revokes one second factor from the enrolled second factors for an account.",
        method: "POST",
        path: "/v2/accounts/mfaEnrollment:withdraw",
        operationId: "identitytoolkit.accounts.mfaEnrollment.withdraw",
        inputSchema: bodySchema,
        execute: (c, p) => c.withdrawMfa(p),
      },
      client
    ),
    buildTool(
      {
        name: "accounts_mfa_sign_in_finalize",
        description: "Verifies the MFA challenge and performs sign-in.",
        method: "POST",
        path: "/v2/accounts/mfaSignIn:finalize",
        operationId: "identitytoolkit.accounts.mfaSignIn.finalize",
        inputSchema: bodySchema,
        execute: (c, p) => c.finalizeMfaSignIn(p),
      },
      client
    ),
    buildTool(
      {
        name: "accounts_mfa_sign_in_start",
        description: "Sends the MFA challenge for multi-factor sign-in.",
        method: "POST",
        path: "/v2/accounts/mfaSignIn:start",
        operationId: "identitytoolkit.accounts.mfaSignIn.start",
        inputSchema: bodySchema,
        execute: (c, p) => c.startMfaSignIn(p),
      },
      client
    ),
    buildTool(
      {
        name: "accounts_revoke_token",
        description: "Revokes a user's token from an Identity Provider.",
        method: "POST",
        path: "/v2/accounts:revokeToken",
        operationId: "identitytoolkit.accounts.revokeToken",
        inputSchema: bodySchema,
        execute: (c, p) => c.revokeToken(p),
      },
      client
    ),
    buildTool(
      {
        name: "default_supported_idps_list",
        description: "Lists all default supported IdPs.",
        method: "GET",
        path: "/v2/defaultSupportedIdps",
        operationId: "identitytoolkit.defaultSupportedIdps.list",
        inputSchema: listIdpsSchema,
        execute: (c, p) => c.listDefaultSupportedIdps(p),
      },
      client
    ),
    buildTool(
      {
        name: "password_policy_get",
        description: "Gets the password policy config set on the project or tenant.",
        method: "GET",
        path: "/v2/passwordPolicy",
        operationId: "identitytoolkit.getPasswordPolicy",
        inputSchema: passwordPolicySchema,
        execute: (c, p) => c.getPasswordPolicy(p),
      },
      client
    ),
    buildTool(
      {
        name: "recaptcha_config_get",
        description: "Gets parameters needed for reCAPTCHA analysis.",
        method: "GET",
        path: "/v2/recaptchaConfig",
        operationId: "identitytoolkit.getRecaptchaConfig",
        inputSchema: recaptchaSchema,
        execute: (c, p) => c.getRecaptchaConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "oauth_idp_configs_delete",
        description: "Deletes an OIDC IdP configuration for an Identity Toolkit project.",
        method: "DELETE",
        path: "/v2/{name}",
        operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.delete",
        inputSchema: nameSchema,
        execute: (c, p) => c.deleteOAuthIdpConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "oauth_idp_configs_get_by_name",
        description: "Retrieves an OIDC IdP configuration for an Identity Toolkit project.",
        method: "GET",
        path: "/v2/{name}",
        operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.get",
        inputSchema: nameSchema,
        execute: (c, p) => c.getOAuthIdpConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "oauth_idp_configs_patch",
        description: "Updates an OIDC IdP configuration for an Identity Toolkit project.",
        method: "PATCH",
        path: "/v2/{name}",
        operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.patch",
        inputSchema: patchNameSchema,
        execute: (c, p) => c.patchOAuthIdpConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "default_supported_idp_configs_list",
        description: "Lists all default supported IdP configurations for an Identity Toolkit project.",
        method: "GET",
        path: "/v2/{parent}/defaultSupportedIdpConfigs",
        operationId: "identitytoolkit.projects.tenants.defaultSupportedIdpConfigs.list",
        inputSchema: listChildrenSchema,
        execute: (c, p) => c.listDefaultSupportedIdpConfigs(p),
      },
      client
    ),
    buildTool(
      {
        name: "default_supported_idp_configs_create",
        description: "Creates a default supported IdP configuration for an Identity Toolkit project.",
        method: "POST",
        path: "/v2/{parent}/defaultSupportedIdpConfigs",
        operationId: "identitytoolkit.projects.tenants.defaultSupportedIdpConfigs.create",
        inputSchema: createDefaultIdpSchema,
        execute: (c, p) => c.createDefaultSupportedIdpConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "inbound_saml_configs_list",
        description: "Lists all inbound SAML configurations for an Identity Toolkit project.",
        method: "GET",
        path: "/v2/{parent}/inboundSamlConfigs",
        operationId: "identitytoolkit.projects.tenants.inboundSamlConfigs.list",
        inputSchema: listChildrenSchema,
        execute: (c, p) => c.listInboundSamlConfigs(p),
      },
      client
    ),
    buildTool(
      {
        name: "inbound_saml_configs_create",
        description: "Creates an inbound SAML configuration for an Identity Toolkit project.",
        method: "POST",
        path: "/v2/{parent}/inboundSamlConfigs",
        operationId: "identitytoolkit.projects.tenants.inboundSamlConfigs.create",
        inputSchema: createSamlSchema,
        execute: (c, p) => c.createInboundSamlConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "oauth_idp_configs_list",
        description: "Lists all OIDC IdP configurations for an Identity Toolkit project.",
        method: "GET",
        path: "/v2/{parent}/oauthIdpConfigs",
        operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.list",
        inputSchema: listChildrenSchema,
        execute: (c, p) => c.listOAuthIdpConfigs(p),
      },
      client
    ),
    buildTool(
      {
        name: "oauth_idp_configs_create",
        description: "Creates an OIDC IdP configuration for an Identity Toolkit project.",
        method: "POST",
        path: "/v2/{parent}/oauthIdpConfigs",
        operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.create",
        inputSchema: createOauthSchema,
        execute: (c, p) => c.createOAuthIdpConfig(p),
      },
      client
    ),
    buildTool(
      {
        name: "tenants_list",
        description: "Lists tenants under the given agent project.",
        method: "GET",
        path: "/v2/{parent}/tenants",
        operationId: "identitytoolkit.projects.tenants.list",
        inputSchema: tenantsSchema,
        execute: (c, p) => c.listTenants(p),
      },
      client
    ),
    buildTool(
      {
        name: "tenants_create",
        description: "Creates a tenant under the given agent project.",
        method: "POST",
        path: "/v2/{parent}/tenants",
        operationId: "identitytoolkit.projects.tenants.create",
        inputSchema: tenantsSchema,
        execute: (c, p) => c.createTenant(p),
      },
      client
    ),
    buildTool(
      {
        name: "identity_platform_initialize_auth",
        description: "Initializes Identity Platform for a Cloud project.",
        method: "POST",
        path: "/v2/{project}/identityPlatform:initializeAuth",
        operationId: "identitytoolkit.projects.identityPlatform.initializeAuth",
        inputSchema: initializeAuthSchema,
        execute: (c, p) => c.initializeAuth(p),
      },
      client
    ),
    buildTool(
      {
        name: "tenants_get_iam_policy",
        description: "Gets the access control policy for a resource.",
        method: "POST",
        path: "/v2/{resource}:getIamPolicy",
        operationId: "identitytoolkit.projects.tenants.getIamPolicy",
        inputSchema: iamSchema,
        execute: (c, p) => c.getIamPolicy(p),
      },
      client
    ),
    buildTool(
      {
        name: "tenants_set_iam_policy",
        description: "Sets the access control policy for a resource.",
        method: "POST",
        path: "/v2/{resource}:setIamPolicy",
        operationId: "identitytoolkit.projects.tenants.setIamPolicy",
        inputSchema: iamSchema,
        execute: (c, p) => c.setIamPolicy(p),
      },
      client
    ),
    buildTool(
      {
        name: "tenants_test_iam_permissions",
        description: "Returns the caller's permissions on a resource.",
        method: "POST",
        path: "/v2/{resource}:testIamPermissions",
        operationId: "identitytoolkit.projects.tenants.testIamPermissions",
        inputSchema: iamSchema,
        execute: (c, p) => c.testIamPermissions(p),
      },
      client
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IdentityToolkitClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IdentityToolkitClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IdentityToolkitClient());

export type { ClientOptions };
