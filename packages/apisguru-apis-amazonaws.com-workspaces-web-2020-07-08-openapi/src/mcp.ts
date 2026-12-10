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

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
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

const stringMapSchema = z
  .record(z.string())
  .optional()
  .describe("A map of string keys to string values");

const ipRuleSchema = z
  .object({
    ipRange: z.string().describe("A single IP address or an IP address range in CIDR notation"),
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
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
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

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function makeTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta,
  schema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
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
      {
        name: "associate_browser_settings",
        description: "Associate a browser settings resource with a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}/browserSettings#browserSettingsArn",
        operationId: "AssociateBrowserSettings",
      },
      z.object({ portalArn: arnSchema, browserSettingsArn: arnSchema }).strict(),
      (input) => client.associateBrowserSettings(input)
    ),
    makeTool(
      {
        name: "associate_ip_access_settings",
        description: "Associate an IP access settings resource with a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn",
        operationId: "AssociateIpAccessSettings",
      },
      z.object({ portalArn: arnSchema, ipAccessSettingsArn: arnSchema }).strict(),
      (input) => client.associateIpAccessSettings(input)
    ),
    makeTool(
      {
        name: "associate_network_settings",
        description: "Associate a network settings resource with a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}/networkSettings#networkSettingsArn",
        operationId: "AssociateNetworkSettings",
      },
      z.object({ portalArn: arnSchema, networkSettingsArn: arnSchema }).strict(),
      (input) => client.associateNetworkSettings(input)
    ),
    makeTool(
      {
        name: "associate_trust_store",
        description: "Associate a trust store with a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}/trustStores#trustStoreArn",
        operationId: "AssociateTrustStore",
      },
      z.object({ portalArn: arnSchema, trustStoreArn: arnSchema }).strict(),
      (input) => client.associateTrustStore(input)
    ),
    makeTool(
      {
        name: "associate_user_access_logging_settings",
        description: "Associate user access logging settings with a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn",
        operationId: "AssociateUserAccessLoggingSettings",
      },
      z
        .object({ portalArn: arnSchema, userAccessLoggingSettingsArn: arnSchema })
        .strict(),
      (input) => client.associateUserAccessLoggingSettings(input)
    ),
    makeTool(
      {
        name: "associate_user_settings",
        description: "Associate a user settings resource with a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}/userSettings#userSettingsArn",
        operationId: "AssociateUserSettings",
      },
      z.object({ portalArn: arnSchema, userSettingsArn: arnSchema }).strict(),
      (input) => client.associateUserSettings(input)
    ),
    makeTool(
      {
        name: "create_browser_settings",
        description: "Create a browser settings resource that controls browser behaviour for a portal.",
        method: "POST",
        path: "/browserSettings",
        operationId: "CreateBrowserSettings",
      },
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
      {
        name: "list_browser_settings",
        description: "Retrieve a paginated list of browser settings.",
        method: "GET",
        path: "/browserSettings",
        operationId: "ListBrowserSettings",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listBrowserSettings(input)
    ),
    makeTool(
      {
        name: "create_identity_provider",
        description: "Create an identity provider resource that is then associated with a web portal.",
        method: "POST",
        path: "/identityProviders",
        operationId: "CreateIdentityProvider",
      },
      z
        .object({
          identityProviderDetails: z
            .record(z.string())
            .describe("The identity provider details keyed by provider configuration name"),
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
      {
        name: "create_ip_access_settings",
        description: "Create an IP access settings resource that can be associated with a web portal.",
        method: "POST",
        path: "/ipAccessSettings",
        operationId: "CreateIpAccessSettings",
      },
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
      {
        name: "list_ip_access_settings",
        description: "Retrieve a paginated list of IP access settings.",
        method: "GET",
        path: "/ipAccessSettings",
        operationId: "ListIpAccessSettings",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listIpAccessSettings(input)
    ),
    makeTool(
      {
        name: "create_network_settings",
        description: "Create a network settings resource defining how streaming instances connect to your VPC.",
        method: "POST",
        path: "/networkSettings",
        operationId: "CreateNetworkSettings",
      },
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
      {
        name: "list_network_settings",
        description: "Retrieve a paginated list of network settings.",
        method: "GET",
        path: "/networkSettings",
        operationId: "ListNetworkSettings",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listNetworkSettings(input)
    ),
    makeTool(
      {
        name: "create_portal",
        description: "Create a web portal.",
        method: "POST",
        path: "/portals",
        operationId: "CreatePortal",
      },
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
      {
        name: "list_portals",
        description: "Retrieve a paginated list of web portals.",
        method: "GET",
        path: "/portals",
        operationId: "ListPortals",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listPortals(input)
    ),
    makeTool(
      {
        name: "create_trust_store",
        description: "Create a trust store containing certificate authority certificates.",
        method: "POST",
        path: "/trustStores",
        operationId: "CreateTrustStore",
      },
      z
        .object({
          certificateList: z.array(z.string()).describe("A list of CA certificates for the trust store"),
          clientToken: clientTokenSchema,
          tags: tagsSchema,
        })
        .strict(),
      (input) => client.createTrustStore(input)
    ),
    makeTool(
      {
        name: "list_trust_stores",
        description: "Retrieve a paginated list of trust stores.",
        method: "GET",
        path: "/trustStores",
        operationId: "ListTrustStores",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listTrustStores(input)
    ),
    makeTool(
      {
        name: "create_user_access_logging_settings",
        description: "Create a user access logging settings resource that can be associated with a web portal.",
        method: "POST",
        path: "/userAccessLoggingSettings",
        operationId: "CreateUserAccessLoggingSettings",
      },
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
      {
        name: "list_user_access_logging_settings",
        description: "Retrieve a paginated list of user access logging settings.",
        method: "GET",
        path: "/userAccessLoggingSettings",
        operationId: "ListUserAccessLoggingSettings",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listUserAccessLoggingSettings(input)
    ),
    makeTool(
      {
        name: "create_user_settings",
        description: "Create a user settings resource controlling data transfer for a portal.",
        method: "POST",
        path: "/userSettings",
        operationId: "CreateUserSettings",
      },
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
      {
        name: "list_user_settings",
        description: "Retrieve a paginated list of user settings.",
        method: "GET",
        path: "/userSettings",
        operationId: "ListUserSettings",
      },
      z.object({ ...pagination }).strict(),
      (input) => client.listUserSettings(input)
    ),
    makeTool(
      {
        name: "delete_browser_settings",
        description: "Delete browser settings.",
        method: "DELETE",
        path: "/browserSettings/{browserSettingsArn}",
        operationId: "DeleteBrowserSettings",
      },
      z.object({ browserSettingsArn: arnSchema }).strict(),
      (input) => client.deleteBrowserSettings(input)
    ),
    makeTool(
      {
        name: "get_browser_settings",
        description: "Get browser settings.",
        method: "GET",
        path: "/browserSettings/{browserSettingsArn}",
        operationId: "GetBrowserSettings",
      },
      z.object({ browserSettingsArn: arnSchema }).strict(),
      (input) => client.getBrowserSettings(input)
    ),
    makeTool(
      {
        name: "update_browser_settings",
        description: "Update browser settings.",
        method: "PATCH",
        path: "/browserSettings/{browserSettingsArn}",
        operationId: "UpdateBrowserSettings",
      },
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
      {
        name: "delete_identity_provider",
        description: "Delete the identity provider.",
        method: "DELETE",
        path: "/identityProviders/{identityProviderArn}",
        operationId: "DeleteIdentityProvider",
      },
      z.object({ identityProviderArn: arnSchema }).strict(),
      (input) => client.deleteIdentityProvider(input)
    ),
    makeTool(
      {
        name: "get_identity_provider",
        description: "Get the identity provider.",
        method: "GET",
        path: "/identityProviders/{identityProviderArn}",
        operationId: "GetIdentityProvider",
      },
      z.object({ identityProviderArn: arnSchema }).strict(),
      (input) => client.getIdentityProvider(input)
    ),
    makeTool(
      {
        name: "update_identity_provider",
        description: "Update the identity provider.",
        method: "PATCH",
        path: "/identityProviders/{identityProviderArn}",
        operationId: "UpdateIdentityProvider",
      },
      z
        .object({
          identityProviderArn: arnSchema,
          clientToken: clientTokenSchema,
          identityProviderDetails: z.record(z.string()).optional(),
          identityProviderName: z.string().min(1).max(32).optional(),
          identityProviderType: z
            .enum(["SAML", "Facebook", "Google", "LoginWithAmazon", "SignInWithApple", "OIDC"])
            .optional(),
        })
        .strict(),
      (input) => client.updateIdentityProvider(input)
    ),
    makeTool(
      {
        name: "delete_ip_access_settings",
        description: "Delete IP access settings.",
        method: "DELETE",
        path: "/ipAccessSettings/{ipAccessSettingsArn}",
        operationId: "DeleteIpAccessSettings",
      },
      z.object({ ipAccessSettingsArn: arnSchema }).strict(),
      (input) => client.deleteIpAccessSettings(input)
    ),
    makeTool(
      {
        name: "get_ip_access_settings",
        description: "Get the IP access settings.",
        method: "GET",
        path: "/ipAccessSettings/{ipAccessSettingsArn}",
        operationId: "GetIpAccessSettings",
      },
      z.object({ ipAccessSettingsArn: arnSchema }).strict(),
      (input) => client.getIpAccessSettings(input)
    ),
    makeTool(
      {
        name: "update_ip_access_settings",
        description: "Update IP access settings.",
        method: "PATCH",
        path: "/ipAccessSettings/{ipAccessSettingsArn}",
        operationId: "UpdateIpAccessSettings",
      },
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
      {
        name: "delete_network_settings",
        description: "Delete network settings.",
        method: "DELETE",
        path: "/networkSettings/{networkSettingsArn}",
        operationId: "DeleteNetworkSettings",
      },
      z.object({ networkSettingsArn: arnSchema }).strict(),
      (input) => client.deleteNetworkSettings(input)
    ),
    makeTool(
      {
        name: "get_network_settings",
        description: "Get the network settings.",
        method: "GET",
        path: "/networkSettings/{networkSettingsArn}",
        operationId: "GetNetworkSettings",
      },
      z.object({ networkSettingsArn: arnSchema }).strict(),
      (input) => client.getNetworkSettings(input)
    ),
    makeTool(
      {
        name: "update_network_settings",
        description: "Update network settings.",
        method: "PATCH",
        path: "/networkSettings/{networkSettingsArn}",
        operationId: "UpdateNetworkSettings",
      },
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
      {
        name: "delete_portal",
        description: "Delete a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}",
        operationId: "DeletePortal",
      },
      portalOnlySchema,
      (input) => client.deletePortal(input)
    ),
    makeTool(
      {
        name: "get_portal",
        description: "Get the web portal.",
        method: "GET",
        path: "/portals/{portalArn}",
        operationId: "GetPortal",
      },
      portalOnlySchema,
      (input) => client.getPortal(input)
    ),
    makeTool(
      {
        name: "update_portal",
        description: "Update a web portal.",
        method: "PUT",
        path: "/portals/{portalArn}",
        operationId: "UpdatePortal",
      },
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
      {
        name: "delete_trust_store",
        description: "Delete the trust store.",
        method: "DELETE",
        path: "/trustStores/{trustStoreArn}",
        operationId: "DeleteTrustStore",
      },
      z.object({ trustStoreArn: arnSchema }).strict(),
      (input) => client.deleteTrustStore(input)
    ),
    makeTool(
      {
        name: "get_trust_store",
        description: "Get the trust store.",
        method: "GET",
        path: "/trustStores/{trustStoreArn}",
        operationId: "GetTrustStore",
      },
      z.object({ trustStoreArn: arnSchema }).strict(),
      (input) => client.getTrustStore(input)
    ),
    makeTool(
      {
        name: "update_trust_store",
        description: "Update the trust store.",
        method: "PATCH",
        path: "/trustStores/{trustStoreArn}",
        operationId: "UpdateTrustStore",
      },
      z
        .object({
          trustStoreArn: arnSchema,
          certificatesToAdd: z.array(z.string()).optional(),
          certificatesToDelete: z.array(z.string().min(64).max(64)).optional(),
          clientToken: clientTokenSchema,
        })
        .strict(),
      (input) => client.updateTrustStore(input)
    ),
    makeTool(
      {
        name: "delete_user_access_logging_settings",
        description: "Delete user access logging settings.",
        method: "DELETE",
        path: "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
        operationId: "DeleteUserAccessLoggingSettings",
      },
      z.object({ userAccessLoggingSettingsArn: arnSchema }).strict(),
      (input) => client.deleteUserAccessLoggingSettings(input)
    ),
    makeTool(
      {
        name: "get_user_access_logging_settings",
        description: "Get user access logging settings.",
        method: "GET",
        path: "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
        operationId: "GetUserAccessLoggingSettings",
      },
      z.object({ userAccessLoggingSettingsArn: arnSchema }).strict(),
      (input) => client.getUserAccessLoggingSettings(input)
    ),
    makeTool(
      {
        name: "update_user_access_logging_settings",
        description: "Update the user access logging settings.",
        method: "PATCH",
        path: "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
        operationId: "UpdateUserAccessLoggingSettings",
      },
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
      {
        name: "delete_user_settings",
        description: "Delete user settings.",
        method: "DELETE",
        path: "/userSettings/{userSettingsArn}",
        operationId: "DeleteUserSettings",
      },
      z.object({ userSettingsArn: arnSchema }).strict(),
      (input) => client.deleteUserSettings(input)
    ),
    makeTool(
      {
        name: "get_user_settings",
        description: "Get user settings.",
        method: "GET",
        path: "/userSettings/{userSettingsArn}",
        operationId: "GetUserSettings",
      },
      z.object({ userSettingsArn: arnSchema }).strict(),
      (input) => client.getUserSettings(input)
    ),
    makeTool(
      {
        name: "update_user_settings",
        description: "Update the user settings.",
        method: "PATCH",
        path: "/userSettings/{userSettingsArn}",
        operationId: "UpdateUserSettings",
      },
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
      {
        name: "disassociate_browser_settings",
        description: "Disassociate browser settings from a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}/browserSettings",
        operationId: "DisassociateBrowserSettings",
      },
      portalOnlySchema,
      (input) => client.disassociateBrowserSettings(input)
    ),
    makeTool(
      {
        name: "disassociate_ip_access_settings",
        description: "Disassociate IP access settings from a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}/ipAccessSettings",
        operationId: "DisassociateIpAccessSettings",
      },
      portalOnlySchema,
      (input) => client.disassociateIpAccessSettings(input)
    ),
    makeTool(
      {
        name: "disassociate_network_settings",
        description: "Disassociate network settings from a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}/networkSettings",
        operationId: "DisassociateNetworkSettings",
      },
      portalOnlySchema,
      (input) => client.disassociateNetworkSettings(input)
    ),
    makeTool(
      {
        name: "disassociate_trust_store",
        description: "Disassociate a trust store from a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}/trustStores",
        operationId: "DisassociateTrustStore",
      },
      portalOnlySchema,
      (input) => client.disassociateTrustStore(input)
    ),
    makeTool(
      {
        name: "disassociate_user_access_logging_settings",
        description: "Disassociate user access logging settings from a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}/userAccessLoggingSettings",
        operationId: "DisassociateUserAccessLoggingSettings",
      },
      portalOnlySchema,
      (input) => client.disassociateUserAccessLoggingSettings(input)
    ),
    makeTool(
      {
        name: "disassociate_user_settings",
        description: "Disassociate user settings from a web portal.",
        method: "DELETE",
        path: "/portals/{portalArn}/userSettings",
        operationId: "DisassociateUserSettings",
      },
      portalOnlySchema,
      (input) => client.disassociateUserSettings(input)
    ),
    makeTool(
      {
        name: "get_portal_service_provider_metadata",
        description: "Get the service provider SAML metadata of a portal.",
        method: "GET",
        path: "/portalIdp/{portalArn}",
        operationId: "GetPortalServiceProviderMetadata",
      },
      portalOnlySchema,
      (input) => client.getPortalServiceProviderMetadata(input)
    ),
    makeTool(
      {
        name: "get_trust_store_certificate",
        description: "Get a trust store certificate by thumbprint.",
        method: "GET",
        path: "/trustStores/{trustStoreArn}/certificate#thumbprint",
        operationId: "GetTrustStoreCertificate",
      },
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
      {
        name: "list_identity_providers",
        description: "Retrieve a paginated list of identity providers for a web portal.",
        method: "GET",
        path: "/portals/{portalArn}/identityProviders",
        operationId: "ListIdentityProviders",
      },
      portalPageSchema,
      (input) => client.listIdentityProviders(input)
    ),
    makeTool(
      {
        name: "list_tags_for_resource",
        description: "Retrieve the tags of a resource.",
        method: "GET",
        path: "/tags/{resourceArn}",
        operationId: "ListTagsForResource",
      },
      z.object({ resourceArn: arnSchema }).strict(),
      (input) => client.listTagsForResource(input)
    ),
    makeTool(
      {
        name: "tag_resource",
        description: "Add or overwrite one or more tags for the specified resource.",
        method: "POST",
        path: "/tags/{resourceArn}",
        operationId: "TagResource",
      },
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
      {
        name: "list_trust_store_certificates",
        description: "Retrieve a paginated list of trust store certificates.",
        method: "GET",
        path: "/trustStores/{trustStoreArn}/certificates",
        operationId: "ListTrustStoreCertificates",
      },
      z.object({ trustStoreArn: arnSchema, ...pagination }).strict(),
      (input) => client.listTrustStoreCertificates(input)
    ),
    makeTool(
      {
        name: "untag_resource",
        description: "Remove one or more tags from the specified resource.",
        method: "DELETE",
        path: "/tags/{resourceArn}#tagKeys",
        operationId: "UntagResource",
      },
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
