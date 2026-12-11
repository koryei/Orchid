import { z } from "zod";
import { ApiError, WorkSpacesWebClient } from "./client";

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

/** Semantic MCP server exposing every operation of Amazon WorkSpaces Web. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi";
const SERVER_VERSION = "2020-07-08";

/** Maximum serialized size of a tool input (bytes of JSON text). */
const MAX_INPUT_CHARS = 262_144;
/** Maximum nesting depth accepted for a tool input. */
const MAX_INPUT_DEPTH = 12;
/** Maximum length of a tool error message returned to the caller. */
const MAX_ERROR_CHARS = 400;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

function redact(text: string): string {
  const cleaned = text
    .replace(/(Authorization|X-Amz-Security-Token|X-Amz-Credential)(\s*[:=]\s*)\S+/gi, "$1$2[REDACTED]")
    .replace(/\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g, "[REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  return cleaned.length > MAX_ERROR_CHARS ? `${cleaned.slice(0, MAX_ERROR_CHARS)}[truncated]` : cleaned;
}

function measureDepth(value: unknown, depth = 0): number {
  if (depth > MAX_INPUT_DEPTH) {
    return depth;
  }
  if (value === null || typeof value !== "object") {
    return depth;
  }
  let deepest = depth;
  for (const item of Array.isArray(value) ? value : Object.values(value as Record<string, unknown>)) {
    const child = measureDepth(item, depth + 1);
    if (child > deepest) {
      deepest = child;
    }
  }
  return deepest;
}

/** Reject oversized or pathologically nested tool input before Zod parses it. */
function assertBoundedInput(input: unknown): void {
  if (measureDepth(input) > MAX_INPUT_DEPTH) {
    throw new Error("MCP input rejected: nesting depth exceeded");
  }
  let serialized = "";
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("MCP input rejected: not serializable");
  }
  if (serialized.length > MAX_INPUT_CHARS) {
    throw new Error("MCP input rejected: payload too large");
  }
}

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .refine((value) => !CONTROL_CHARS.test(value), "ARN must not contain control characters")
  .refine((value) => !value.includes("..") && !value.includes("\\"), "ARN must not contain traversal sequences")
  .describe("The Amazon Resource Name (ARN) of the resource");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("The maximum number of results to be included in the next page");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("The pagination token used to retrieve the next page of results");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(512)
  .optional()
  .describe("Idempotency token for the request");

const enabledSchema = z
  .enum(["Disabled", "Enabled"])
  .describe("Specifies whether the user capability is enabled");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key of the tag"),
    Value: z.string().min(1).max(256).describe("The value of the tag"),
  })
  .strict();

const tagsSchema = z
  .array(tagSchema)
  .min(0)
  .max(200)
  .optional()
  .describe("The tags to add to the resource");

/** String map that refuses prototype-polluting and oversized keys. */
function safeStringMapSchema(label: string, maxEntries: number, maxValueLength: number) {
  return z
    .record(z.string().max(maxValueLength))
    .superRefine((value, ctx) => {
      const keys = Object.keys(value);
      if (keys.length > maxEntries) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} has too many entries` });
      }
      for (const key of keys) {
        if (UNSAFE_KEYS.has(key) || CONTROL_CHARS.test(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} contains an unsafe key` });
        }
      }
    });
}

const stringMapSchema = safeStringMapSchema("additionalEncryptionContext", 50, 1024)
  .optional()
  .describe("A map of string keys to string values");

const identityProviderDetailsSchema = safeStringMapSchema("identityProviderDetails", 50, 2048).describe(
  "The identity provider details keyed by provider configuration name"
);

const ipRuleSchema = z
  .object({
    ipRange: z.string().max(256).describe("A single IP address or an IP address range in CIDR notation"),
    description: z.string().min(1).max(256).optional().describe("The description of the IP rule"),
  })
  .strict();

const ipRulesSchema = z.array(ipRuleSchema).min(1).max(100).describe("The IP rules of the settings");

const pagination = {
  maxResults: maxResultsSchema,
  nextToken: nextTokenSchema,
};

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redact(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertBoundedInput(input);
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

function makeTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  schema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, execute),
  };
}

const portalOnlySchema = z.object({ portalArn: arnSchema }).strict();
const portalPageSchema = z.object({ portalArn: arnSchema, ...pagination }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: WorkSpacesWebClient): readonly McpTool[] {
  return [
    makeTool(
      "associate_browser_settings",
      "Associate a browser settings resource with a web portal.",
      "PUT",
      "/portals/{portalArn}/browserSettings#browserSettingsArn",
      "AssociateBrowserSettings",
      z.object({ portalArn: arnSchema, browserSettingsArn: arnSchema }).strict(),
      (input) => client.associateBrowserSettings(input)
    ),
    makeTool(
      "associate_ip_access_settings",
      "Associate an IP access settings resource with a web portal.",
      "PUT",
      "/portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn",
      "AssociateIpAccessSettings",
      z.object({ portalArn: arnSchema, ipAccessSettingsArn: arnSchema }).strict(),
      (input) => client.associateIpAccessSettings(input)
    ),
    makeTool(
      "associate_network_settings",
      "Associate a network settings resource with a web portal.",
      "PUT",
      "/portals/{portalArn}/networkSettings#networkSettingsArn",
      "AssociateNetworkSettings",
      z.object({ portalArn: arnSchema, networkSettingsArn: arnSchema }).strict(),
      (input) => client.associateNetworkSettings(input)
    ),
    makeTool(
      "associate_trust_store",
      "Associate a trust store with a web portal.",
      "PUT",
      "/portals/{portalArn}/trustStores#trustStoreArn",
      "AssociateTrustStore",
      z.object({ portalArn: arnSchema, trustStoreArn: arnSchema }).strict(),
      (input) => client.associateTrustStore(input)
    ),
    makeTool(
      "associate_user_access_logging_settings",
      "Associate user access logging settings with a web portal.",
      "PUT",
      "/portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn",
      "AssociateUserAccessLoggingSettings",
      z.object({ portalArn: arnSchema, userAccessLoggingSettingsArn: arnSchema }).strict(),
      (input) => client.associateUserAccessLoggingSettings(input)
    ),
    makeTool(
      "associate_user_settings",
      "Associate a user settings resource with a web portal.",
      "PUT",
      "/portals/{portalArn}/userSettings#userSettingsArn",
      "AssociateUserSettings",
      z.object({ portalArn: arnSchema, userSettingsArn: arnSchema }).strict(),
      (input) => client.associateUserSettings(input)
    ),
    makeTool(
      "create_browser_settings",
      "Create a browser settings resource that controls browser behaviour for a portal.",
      "POST",
      "/browserSettings",
      "CreateBrowserSettings",
      z
        .object({
          browserPolicy: z
            .string()
            .min(2)
            .max(131072)
            .describe("A JSON string containing Chrome Enterprise policies"),
          additionalEncryptionContext: stringMapSchema,
          clientToken: clientTokenSchema,
          customerManagedKey: z.string().min(20).max(2048).optional().describe("The KMS key ARN"),
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createBrowserSettings(input)
    ),
    makeTool(
      "list_browser_settings",
      "Retrieve a paginated list of browser settings.",
      "GET",
      "/browserSettings",
      "ListBrowserSettings",
      z.object({ ...pagination }).strict(),
      (input) => client.listBrowserSettings(input)
    ),
    makeTool(
      "create_identity_provider",
      "Create an identity provider resource that is then associated with a web portal.",
      "POST",
      "/identityProviders",
      "CreateIdentityProvider",
      z
        .object({
          identityProviderDetails: identityProviderDetailsSchema,
          identityProviderName: z.string().min(1).max(32).describe("The identity provider name"),
          identityProviderType: z
            .enum(["SAML", "Facebook", "Google", "LoginWithAmazon", "SignInWithApple", "OIDC"])
            .describe("The identity provider type"),
          portalArn: arnSchema,
          clientToken: clientTokenSchema,
        })
        .strict(),
      (input) => client.createIdentityProvider(input)
    ),
    makeTool(
      "create_ip_access_settings",
      "Create an IP access settings resource that can be associated with a web portal.",
      "POST",
      "/ipAccessSettings",
      "CreateIpAccessSettings",
      z
        .object({
          ipRules: ipRulesSchema,
          additionalEncryptionContext: stringMapSchema,
          clientToken: clientTokenSchema,
          customerManagedKey: z.string().min(20).max(2048).optional(),
          description: z.string().min(1).max(256).optional(),
          displayName: z.string().min(1).max(64).optional(),
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createIpAccessSettings(input)
    ),
    makeTool(
      "list_ip_access_settings",
      "Retrieve a paginated list of IP access settings.",
      "GET",
      "/ipAccessSettings",
      "ListIpAccessSettings",
      z.object({ ...pagination }).strict(),
      (input) => client.listIpAccessSettings(input)
    ),
    makeTool(
      "create_network_settings",
      "Create a network settings resource defining how streaming instances connect to your VPC.",
      "POST",
      "/networkSettings",
      "CreateNetworkSettings",
      z
        .object({
          securityGroupIds: z.array(z.string().min(1).max(128)).min(1).max(5),
          subnetIds: z.array(z.string().min(1).max(32)).min(2).max(3),
          vpcId: z.string().min(1).max(255).describe("The VPC that streaming instances will connect to"),
          clientToken: clientTokenSchema,
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createNetworkSettings(input)
    ),
    makeTool(
      "list_network_settings",
      "Retrieve a paginated list of network settings.",
      "GET",
      "/networkSettings",
      "ListNetworkSettings",
      z.object({ ...pagination }).strict(),
      (input) => client.listNetworkSettings(input)
    ),
    makeTool(
      "create_portal",
      "Create a web portal.",
      "POST",
      "/portals",
      "CreatePortal",
      z
        .object({
          additionalEncryptionContext: stringMapSchema,
          authenticationType: z
            .enum(["Standard", "IAM_Identity_Center"])
            .optional()
            .describe("The authentication integration points used when signing into the portal"),
          clientToken: clientTokenSchema,
          customerManagedKey: z.string().min(20).max(2048).optional(),
          displayName: z.string().min(1).max(64).optional().describe("The name of the web portal"),
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createPortal(input)
    ),
    makeTool(
      "list_portals",
      "Retrieve a paginated list of web portals.",
      "GET",
      "/portals",
      "ListPortals",
      z.object({ ...pagination }).strict(),
      (input) => client.listPortals(input)
    ),
    makeTool(
      "create_trust_store",
      "Create a trust store containing certificate authority certificates.",
      "POST",
      "/trustStores",
      "CreateTrustStore",
      z
        .object({
          certificateList: z
            .array(z.string().min(1).max(8192))
            .min(1)
            .max(20)
            .describe("A list of CA certificates for the trust store"),
          clientToken: clientTokenSchema,
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createTrustStore(input)
    ),
    makeTool(
      "list_trust_stores",
      "Retrieve a paginated list of trust stores.",
      "GET",
      "/trustStores",
      "ListTrustStores",
      z.object({ ...pagination }).strict(),
      (input) => client.listTrustStores(input)
    ),
    makeTool(
      "create_user_access_logging_settings",
      "Create a user access logging settings resource that can be associated with a web portal.",
      "POST",
      "/userAccessLoggingSettings",
      "CreateUserAccessLoggingSettings",
      z
        .object({
          kinesisStreamArn: z
            .string()
            .min(20)
            .max(2048)
            .describe("The ARN of the Kinesis stream that receives log events"),
          clientToken: clientTokenSchema,
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createUserAccessLoggingSettings(input)
    ),
    makeTool(
      "list_user_access_logging_settings",
      "Retrieve a paginated list of user access logging settings.",
      "GET",
      "/userAccessLoggingSettings",
      "ListUserAccessLoggingSettings",
      z.object({ ...pagination }).strict(),
      (input) => client.listUserAccessLoggingSettings(input)
    ),
    makeTool(
      "create_user_settings",
      "Create a user settings resource controlling data transfer for a portal.",
      "POST",
      "/userSettings",
      "CreateUserSettings",
      z
        .object({
          copyAllowed: enabledSchema,
          downloadAllowed: enabledSchema,
          pasteAllowed: enabledSchema,
          printAllowed: enabledSchema,
          uploadAllowed: enabledSchema,
          clientToken: clientTokenSchema,
          disconnectTimeoutInMinutes: z.number().int().min(1).max(600).optional(),
          idleDisconnectTimeoutInMinutes: z.number().int().min(0).max(60).optional(),
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createUserSettings(input)
    ),
    makeTool(
      "list_user_settings",
      "Retrieve a paginated list of user settings.",
      "GET",
      "/userSettings",
      "ListUserSettings",
      z.object({ ...pagination }).strict(),
      (input) => client.listUserSettings(input)
    ),
    makeTool(
      "delete_browser_settings",
      "Delete browser settings.",
      "DELETE",
      "/browserSettings/{browserSettingsArn}",
      "DeleteBrowserSettings",
      z.object({ browserSettingsArn: arnSchema }).strict(),
      (input) => client.deleteBrowserSettings(input)
    ),
    makeTool(
      "get_browser_settings",
      "Get browser settings.",
      "GET",
      "/browserSettings/{browserSettingsArn}",
      "GetBrowserSettings",
      z.object({ browserSettingsArn: arnSchema }).strict(),
      (input) => client.getBrowserSettings(input)
    ),
    makeTool(
      "update_browser_settings",
      "Update browser settings.",
      "PATCH",
      "/browserSettings/{browserSettingsArn}",
      "UpdateBrowserSettings",
      z
        .object({
          browserSettingsArn: arnSchema,
          browserPolicy: z.string().min(2).max(131072).optional(),
          clientToken: clientTokenSchema,
        })
        .strict(),
      (input) => client.updateBrowserSettings(input)
    ),
    makeTool(
      "delete_identity_provider",
      "Delete the identity provider.",
      "DELETE",
      "/identityProviders/{identityProviderArn}",
      "DeleteIdentityProvider",
      z.object({ identityProviderArn: arnSchema }).strict(),
      (input) => client.deleteIdentityProvider(input)
    ),
    makeTool(
      "get_identity_provider",
      "Get the identity provider.",
      "GET",
      "/identityProviders/{identityProviderArn}",
      "GetIdentityProvider",
      z.object({ identityProviderArn: arnSchema }).strict(),
      (input) => client.getIdentityProvider(input)
    ),
    makeTool(
      "update_identity_provider",
      "Update the identity provider.",
      "PATCH",
      "/identityProviders/{identityProviderArn}",
      "UpdateIdentityProvider",
      z
        .object({
          identityProviderArn: arnSchema,
          clientToken: clientTokenSchema,
          identityProviderDetails: safeStringMapSchema("identityProviderDetails", 50, 2048).optional(),
          identityProviderName: z.string().min(1).max(32).optional(),
          identityProviderType: z
            .enum(["SAML", "Facebook", "Google", "LoginWithAmazon", "SignInWithApple", "OIDC"])
            .optional(),
        })
        .strict(),
      (input) => client.updateIdentityProvider(input)
    ),
    makeTool(
      "delete_ip_access_settings",
      "Delete IP access settings.",
      "DELETE",
      "/ipAccessSettings/{ipAccessSettingsArn}",
      "DeleteIpAccessSettings",
      z.object({ ipAccessSettingsArn: arnSchema }).strict(),
      (input) => client.deleteIpAccessSettings(input)
    ),
    makeTool(
      "get_ip_access_settings",
      "Get the IP access settings.",
      "GET",
      "/ipAccessSettings/{ipAccessSettingsArn}",
      "GetIpAccessSettings",
      z.object({ ipAccessSettingsArn: arnSchema }).strict(),
      (input) => client.getIpAccessSettings(input)
    ),
    makeTool(
      "update_ip_access_settings",
      "Update IP access settings.",
      "PATCH",
      "/ipAccessSettings/{ipAccessSettingsArn}",
      "UpdateIpAccessSettings",
      z
        .object({
          ipAccessSettingsArn: arnSchema,
          clientToken: clientTokenSchema,
          description: z.string().min(1).max(256).optional(),
          displayName: z.string().min(1).max(64).optional(),
          ipRules: z.array(ipRuleSchema).min(1).max(100).optional(),
        })
        .strict(),
      (input) => client.updateIpAccessSettings(input)
    ),
    makeTool(
      "delete_network_settings",
      "Delete network settings.",
      "DELETE",
      "/networkSettings/{networkSettingsArn}",
      "DeleteNetworkSettings",
      z.object({ networkSettingsArn: arnSchema }).strict(),
      (input) => client.deleteNetworkSettings(input)
    ),
    makeTool(
      "get_network_settings",
      "Get the network settings.",
      "GET",
      "/networkSettings/{networkSettingsArn}",
      "GetNetworkSettings",
      z.object({ networkSettingsArn: arnSchema }).strict(),
      (input) => client.getNetworkSettings(input)
    ),
    makeTool(
      "update_network_settings",
      "Update network settings.",
      "PATCH",
      "/networkSettings/{networkSettingsArn}",
      "UpdateNetworkSettings",
      z
        .object({
          networkSettingsArn: arnSchema,
          clientToken: clientTokenSchema,
          securityGroupIds: z.array(z.string().min(1).max(128)).min(1).max(5).optional(),
          subnetIds: z.array(z.string().min(1).max(32)).min(2).max(3).optional(),
          vpcId: z.string().min(1).max(255).optional(),
        })
        .strict(),
      (input) => client.updateNetworkSettings(input)
    ),
    makeTool(
      "delete_portal",
      "Delete a web portal.",
      "DELETE",
      "/portals/{portalArn}",
      "DeletePortal",
      portalOnlySchema,
      (input) => client.deletePortal(input)
    ),
    makeTool(
      "get_portal",
      "Get the web portal.",
      "GET",
      "/portals/{portalArn}",
      "GetPortal",
      portalOnlySchema,
      (input) => client.getPortal(input)
    ),
    makeTool(
      "update_portal",
      "Update a web portal.",
      "PUT",
      "/portals/{portalArn}",
      "UpdatePortal",
      z
        .object({
          portalArn: arnSchema,
          authenticationType: z.enum(["Standard", "IAM_Identity_Center"]).optional(),
          displayName: z.string().min(1).max(64).optional(),
        })
        .strict(),
      (input) => client.updatePortal(input)
    ),
    makeTool(
      "delete_trust_store",
      "Delete the trust store.",
      "DELETE",
      "/trustStores/{trustStoreArn}",
      "DeleteTrustStore",
      z.object({ trustStoreArn: arnSchema }).strict(),
      (input) => client.deleteTrustStore(input)
    ),
    makeTool(
      "get_trust_store",
      "Get the trust store.",
      "GET",
      "/trustStores/{trustStoreArn}",
      "GetTrustStore",
      z.object({ trustStoreArn: arnSchema }).strict(),
      (input) => client.getTrustStore(input)
    ),
    makeTool(
      "update_trust_store",
      "Update the trust store.",
      "PATCH",
      "/trustStores/{trustStoreArn}",
      "UpdateTrustStore",
      z
        .object({
          trustStoreArn: arnSchema,
          certificatesToAdd: z.array(z.string().min(1).max(8192)).max(20).optional(),
          certificatesToDelete: z.array(z.string().min(64).max(64)).max(20).optional(),
          clientToken: clientTokenSchema,
        })
        .strict(),
      (input) => client.updateTrustStore(input)
    ),
    makeTool(
      "delete_user_access_logging_settings",
      "Delete user access logging settings.",
      "DELETE",
      "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
      "DeleteUserAccessLoggingSettings",
      z.object({ userAccessLoggingSettingsArn: arnSchema }).strict(),
      (input) => client.deleteUserAccessLoggingSettings(input)
    ),
    makeTool(
      "get_user_access_logging_settings",
      "Get user access logging settings.",
      "GET",
      "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
      "GetUserAccessLoggingSettings",
      z.object({ userAccessLoggingSettingsArn: arnSchema }).strict(),
      (input) => client.getUserAccessLoggingSettings(input)
    ),
    makeTool(
      "update_user_access_logging_settings",
      "Update the user access logging settings.",
      "PATCH",
      "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
      "UpdateUserAccessLoggingSettings",
      z
        .object({
          userAccessLoggingSettingsArn: arnSchema,
          clientToken: clientTokenSchema,
          kinesisStreamArn: z.string().min(20).max(2048).optional(),
        })
        .strict(),
      (input) => client.updateUserAccessLoggingSettings(input)
    ),
    makeTool(
      "delete_user_settings",
      "Delete user settings.",
      "DELETE",
      "/userSettings/{userSettingsArn}",
      "DeleteUserSettings",
      z.object({ userSettingsArn: arnSchema }).strict(),
      (input) => client.deleteUserSettings(input)
    ),
    makeTool(
      "get_user_settings",
      "Get user settings.",
      "GET",
      "/userSettings/{userSettingsArn}",
      "GetUserSettings",
      z.object({ userSettingsArn: arnSchema }).strict(),
      (input) => client.getUserSettings(input)
    ),
    makeTool(
      "update_user_settings",
      "Update the user settings.",
      "PATCH",
      "/userSettings/{userSettingsArn}",
      "UpdateUserSettings",
      z
        .object({
          userSettingsArn: arnSchema,
          clientToken: clientTokenSchema,
          copyAllowed: enabledSchema.optional(),
          disconnectTimeoutInMinutes: z.number().int().min(1).max(600).optional(),
          downloadAllowed: enabledSchema.optional(),
          idleDisconnectTimeoutInMinutes: z.number().int().min(0).max(60).optional(),
          pasteAllowed: enabledSchema.optional(),
          printAllowed: enabledSchema.optional(),
          uploadAllowed: enabledSchema.optional(),
        })
        .strict(),
      (input) => client.updateUserSettings(input)
    ),
    makeTool(
      "disassociate_browser_settings",
      "Disassociate browser settings from a web portal.",
      "DELETE",
      "/portals/{portalArn}/browserSettings",
      "DisassociateBrowserSettings",
      portalOnlySchema,
      (input) => client.disassociateBrowserSettings(input)
    ),
    makeTool(
      "disassociate_ip_access_settings",
      "Disassociate IP access settings from a web portal.",
      "DELETE",
      "/portals/{portalArn}/ipAccessSettings",
      "DisassociateIpAccessSettings",
      portalOnlySchema,
      (input) => client.disassociateIpAccessSettings(input)
    ),
    makeTool(
      "disassociate_network_settings",
      "Disassociate network settings from a web portal.",
      "DELETE",
      "/portals/{portalArn}/networkSettings",
      "DisassociateNetworkSettings",
      portalOnlySchema,
      (input) => client.disassociateNetworkSettings(input)
    ),
    makeTool(
      "disassociate_trust_store",
      "Disassociate a trust store from a web portal.",
      "DELETE",
      "/portals/{portalArn}/trustStores",
      "DisassociateTrustStore",
      portalOnlySchema,
      (input) => client.disassociateTrustStore(input)
    ),
    makeTool(
      "disassociate_user_access_logging_settings",
      "Disassociate user access logging settings from a web portal.",
      "DELETE",
      "/portals/{portalArn}/userAccessLoggingSettings",
      "DisassociateUserAccessLoggingSettings",
      portalOnlySchema,
      (input) => client.disassociateUserAccessLoggingSettings(input)
    ),
    makeTool(
      "disassociate_user_settings",
      "Disassociate user settings from a web portal.",
      "DELETE",
      "/portals/{portalArn}/userSettings",
      "DisassociateUserSettings",
      portalOnlySchema,
      (input) => client.disassociateUserSettings(input)
    ),
    makeTool(
      "get_portal_service_provider_metadata",
      "Get the service provider SAML metadata of a portal.",
      "GET",
      "/portalIdp/{portalArn}",
      "GetPortalServiceProviderMetadata",
      portalOnlySchema,
      (input) => client.getPortalServiceProviderMetadata(input)
    ),
    makeTool(
      "get_trust_store_certificate",
      "Get a trust store certificate by thumbprint.",
      "GET",
      "/trustStores/{trustStoreArn}/certificate#thumbprint",
      "GetTrustStoreCertificate",
      z
        .object({
          trustStoreArn: arnSchema,
          thumbprint: z
            .string()
            .min(64)
            .max(64)
            .describe("The thumbprint of the trust store certificate"),
        })
        .strict(),
      (input) => client.getTrustStoreCertificate(input)
    ),
    makeTool(
      "list_identity_providers",
      "Retrieve a paginated list of identity providers for a web portal.",
      "GET",
      "/portals/{portalArn}/identityProviders",
      "ListIdentityProviders",
      portalPageSchema,
      (input) => client.listIdentityProviders(input)
    ),
    makeTool(
      "list_tags_for_resource",
      "Retrieve the tags of a resource.",
      "GET",
      "/tags/{resourceArn}",
      "ListTagsForResource",
      z.object({ resourceArn: arnSchema }).strict(),
      (input) => client.listTagsForResource(input)
    ),
    makeTool(
      "tag_resource",
      "Add or overwrite one or more tags for the specified resource.",
      "POST",
      "/tags/{resourceArn}",
      "TagResource",
      z
        .object({
          resourceArn: arnSchema,
          tags: z.array(tagSchema).min(0).max(200).describe("The tags of the resource"),
          clientToken: clientTokenSchema,
        })
        .strict(),
      (input) => client.tagResource(input)
    ),
    makeTool(
      "list_trust_store_certificates",
      "Retrieve a paginated list of trust store certificates.",
      "GET",
      "/trustStores/{trustStoreArn}/certificates",
      "ListTrustStoreCertificates",
      z.object({ trustStoreArn: arnSchema, ...pagination }).strict(),
      (input) => client.listTrustStoreCertificates(input)
    ),
    makeTool(
      "untag_resource",
      "Remove one or more tags from the specified resource.",
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      "UntagResource",
      z
        .object({
          resourceArn: arnSchema,
          tagKeys: z
            .array(z.string().min(1).max(128))
            .min(0)
            .max(200)
            .describe("The list of tag keys to remove from the resource"),
        })
        .strict(),
      (input) => client.untagResource(input)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorkSpacesWebClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkSpacesWebClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkSpacesWebClient());
