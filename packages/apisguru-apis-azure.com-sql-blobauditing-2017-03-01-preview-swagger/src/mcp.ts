import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BlobAuditingPolicyName,
  type ClientOptions,
  type DatabaseBlobAuditingPolicy,
  type DatabaseBlobAuditingPolicyListResult,
  type ExtendedDatabaseBlobAuditingPolicy,
  type ExtendedServerBlobAuditingPolicy,
  type ServerBlobAuditingPolicy,
  type ServerBlobAuditingPolicyListResult,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure SQL Blob Auditing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-blobauditing-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_SETTINGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingSettings";
const SERVER_POLICY_PATH = `${SERVER_SETTINGS_PATH}/{blobAuditingPolicyName}`;
const DATABASE_SETTINGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings";
const DATABASE_POLICY_PATH = `${DATABASE_SETTINGS_PATH}/{blobAuditingPolicyName}`;
const EXTENDED_DATABASE_POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extendedAuditingSettings/{blobAuditingPolicyName}";
const EXTENDED_SERVER_POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/extendedAuditingSettings/{blobAuditingPolicyName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2017-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z.string().min(1).describe("The name of the server");

const databaseNameSchema = z.string().min(1).describe("The name of the database");

const blobAuditingPolicyNameSchema = z
  .enum(["default"])
  .describe("The name of the blob auditing policy; the only supported value is default");

const serverScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  apiVersion: apiVersionSchema,
};

const serverPolicyShape = {
  ...serverScopeShape,
  blobAuditingPolicyName: blobAuditingPolicyNameSchema,
};

const databaseScopeShape = {
  ...serverScopeShape,
  databaseName: databaseNameSchema,
};

const databasePolicyShape = {
  ...databaseScopeShape,
  blobAuditingPolicyName: blobAuditingPolicyNameSchema,
};

const serverBlobAuditingPoliciesListByServerSchema = z.object(serverScopeShape).strict();
const serverBlobAuditingPoliciesGetSchema = z.object(serverPolicyShape).strict();
const databaseBlobAuditingPoliciesListByDatabaseSchema = z.object(databaseScopeShape).strict();
const databaseBlobAuditingPoliciesGetSchema = z.object(databasePolicyShape).strict();
const extendedDatabaseBlobAuditingPoliciesGetSchema = z.object(databasePolicyShape).strict();
const extendedServerBlobAuditingPoliciesGetSchema = z.object(serverPolicyShape).strict();

const stateSchema = z
  .enum(["Enabled", "Disabled"])
  .describe(
    "The state of the policy. If state is Enabled, storageEndpoint or isAzureMonitorTargetEnabled are required."
  );

const auditActionsAndGroupsSchema = z
  .array(z.string())
  .optional()
  .describe("The Actions-Groups and Actions to audit");

const isAzureMonitorTargetEnabledSchema = z
  .boolean()
  .optional()
  .describe("Whether audit events are sent to Azure Monitor");

const isStorageSecondaryKeyInUseSchema = z
  .boolean()
  .optional()
  .describe("Whether storageAccountAccessKey is the storage account's secondary key");

const queueDelayMsSchema = z
  .number()
  .int()
  .optional()
  .describe("Milliseconds that can elapse before audit actions are forced to be processed");

const retentionDaysSchema = z
  .number()
  .int()
  .optional()
  .describe("Number of days to keep the audit logs in the storage account");

const storageAccountAccessKeySchema = z
  .string()
  .optional()
  .describe("Identifier key of the auditing storage account");

const storageAccountSubscriptionIdSchema = z
  .string()
  .uuid()
  .optional()
  .describe("Blob storage subscription Id");

const storageEndpointSchema = z
  .string()
  .optional()
  .describe("Blob storage endpoint, e.g. https://MyAccount.blob.core.windows.net");

const policyPropertiesShape = {
  auditActionsAndGroups: auditActionsAndGroupsSchema,
  isAzureMonitorTargetEnabled: isAzureMonitorTargetEnabledSchema,
  isStorageSecondaryKeyInUse: isStorageSecondaryKeyInUseSchema,
  queueDelayMs: queueDelayMsSchema,
  retentionDays: retentionDaysSchema,
  state: stateSchema,
  storageAccountAccessKey: storageAccountAccessKeySchema,
  storageAccountSubscriptionId: storageAccountSubscriptionIdSchema,
  storageEndpoint: storageEndpointSchema,
};

const blobAuditingPolicyPropertiesSchema = z.object(policyPropertiesShape).strict();

const extendedBlobAuditingPolicyPropertiesSchema = z
  .object({
    ...policyPropertiesShape,
    predicateExpression: z
      .string()
      .optional()
      .describe("Condition of the where clause applied when creating an audit"),
  })
  .strict();

const resourceMetadataShape = {
  id: z.string().optional().describe("Resource ID"),
  name: z.string().optional().describe("Resource name"),
  type: z.string().optional().describe("Resource type"),
};

const serverPolicyBodySchema = z
  .object({
    ...resourceMetadataShape,
    properties: blobAuditingPolicyPropertiesSchema.optional(),
  })
  .strict();

const databasePolicyBodySchema = z
  .object({
    ...resourceMetadataShape,
    kind: z.string().optional().describe("Resource kind"),
    properties: blobAuditingPolicyPropertiesSchema.optional(),
  })
  .strict();

const extendedServerPolicyBodySchema = z
  .object({
    ...resourceMetadataShape,
    properties: extendedBlobAuditingPolicyPropertiesSchema.optional(),
  })
  .strict();

const extendedDatabasePolicyBodySchema = z
  .object({
    ...resourceMetadataShape,
    properties: extendedBlobAuditingPolicyPropertiesSchema.optional(),
  })
  .strict();

const serverBlobAuditingPoliciesCreateOrUpdateSchema = z
  .object({
    ...serverPolicyShape,
    body: serverPolicyBodySchema.describe("Properties of the blob auditing policy"),
  })
  .strict();

const databaseBlobAuditingPoliciesCreateOrUpdateSchema = z
  .object({
    ...databasePolicyShape,
    body: databasePolicyBodySchema.describe("The database blob auditing policy"),
  })
  .strict();

const extendedServerBlobAuditingPoliciesCreateOrUpdateSchema = z
  .object({
    ...serverPolicyShape,
    body: extendedServerPolicyBodySchema.describe("Properties of the extended blob auditing policy"),
  })
  .strict();

const extendedDatabaseBlobAuditingPoliciesCreateOrUpdateSchema = z
  .object({
    ...databasePolicyShape,
    body: extendedDatabasePolicyBodySchema.describe("The extended database blob auditing policy"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "server_blob_auditing_policies_list_by_server",
      description: `Lists auditing settings of a server from GET ${SERVER_SETTINGS_PATH}.`,
      method: "GET",
      path: SERVER_SETTINGS_PATH,
      operationId: "ServerBlobAuditingPolicies_ListByServer",
      inputSchema: serverBlobAuditingPoliciesListByServerSchema,
      handler: (input) =>
        run(
          serverBlobAuditingPoliciesListByServerSchema,
          input,
          async (parsed): Promise<ServerBlobAuditingPolicyListResult> =>
            client.serverBlobAuditingPoliciesListByServer({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "server_blob_auditing_policies_get",
      description: `Gets a server's blob auditing policy from GET ${SERVER_POLICY_PATH}.`,
      method: "GET",
      path: SERVER_POLICY_PATH,
      operationId: "ServerBlobAuditingPolicies_Get",
      inputSchema: serverBlobAuditingPoliciesGetSchema,
      handler: (input) =>
        run(
          serverBlobAuditingPoliciesGetSchema,
          input,
          async (parsed): Promise<ServerBlobAuditingPolicy> =>
            client.serverBlobAuditingPoliciesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              blobAuditingPolicyName: parsed.blobAuditingPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "server_blob_auditing_policies_create_or_update",
      description: `Creates or updates a server's blob auditing policy via PUT ${SERVER_POLICY_PATH}.`,
      method: "PUT",
      path: SERVER_POLICY_PATH,
      operationId: "ServerBlobAuditingPolicies_CreateOrUpdate",
      inputSchema: serverBlobAuditingPoliciesCreateOrUpdateSchema,
      handler: (input) =>
        run(
          serverBlobAuditingPoliciesCreateOrUpdateSchema,
          input,
          async (parsed): Promise<ServerBlobAuditingPolicy | undefined> =>
            client.serverBlobAuditingPoliciesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                blobAuditingPolicyName: parsed.blobAuditingPolicyName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ServerBlobAuditingPolicy
            )
        ),
    },
    {
      name: "database_blob_auditing_policies_list_by_database",
      description: `Lists auditing settings of a database from GET ${DATABASE_SETTINGS_PATH}.`,
      method: "GET",
      path: DATABASE_SETTINGS_PATH,
      operationId: "DatabaseBlobAuditingPolicies_ListByDatabase",
      inputSchema: databaseBlobAuditingPoliciesListByDatabaseSchema,
      handler: (input) =>
        run(
          databaseBlobAuditingPoliciesListByDatabaseSchema,
          input,
          async (parsed): Promise<DatabaseBlobAuditingPolicyListResult> =>
            client.databaseBlobAuditingPoliciesListByDatabase({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "database_blob_auditing_policies_get",
      description: `Gets a database's blob auditing policy from GET ${DATABASE_POLICY_PATH}.`,
      method: "GET",
      path: DATABASE_POLICY_PATH,
      operationId: "DatabaseBlobAuditingPolicies_Get",
      inputSchema: databaseBlobAuditingPoliciesGetSchema,
      handler: (input) =>
        run(
          databaseBlobAuditingPoliciesGetSchema,
          input,
          async (parsed): Promise<DatabaseBlobAuditingPolicy> =>
            client.databaseBlobAuditingPoliciesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              blobAuditingPolicyName: parsed.blobAuditingPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "database_blob_auditing_policies_create_or_update",
      description: `Creates or updates a database's blob auditing policy via PUT ${DATABASE_POLICY_PATH}.`,
      method: "PUT",
      path: DATABASE_POLICY_PATH,
      operationId: "DatabaseBlobAuditingPolicies_CreateOrUpdate",
      inputSchema: databaseBlobAuditingPoliciesCreateOrUpdateSchema,
      handler: (input) =>
        run(
          databaseBlobAuditingPoliciesCreateOrUpdateSchema,
          input,
          async (parsed): Promise<DatabaseBlobAuditingPolicy> =>
            client.databaseBlobAuditingPoliciesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
                blobAuditingPolicyName: parsed.blobAuditingPolicyName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as DatabaseBlobAuditingPolicy
            )
        ),
    },
    {
      name: "extended_database_blob_auditing_policies_get",
      description: `Gets an extended database's blob auditing policy from GET ${EXTENDED_DATABASE_POLICY_PATH}.`,
      method: "GET",
      path: EXTENDED_DATABASE_POLICY_PATH,
      operationId: "ExtendedDatabaseBlobAuditingPolicies_Get",
      inputSchema: extendedDatabaseBlobAuditingPoliciesGetSchema,
      handler: (input) =>
        run(
          extendedDatabaseBlobAuditingPoliciesGetSchema,
          input,
          async (parsed): Promise<ExtendedDatabaseBlobAuditingPolicy> =>
            client.extendedDatabaseBlobAuditingPoliciesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              blobAuditingPolicyName: parsed.blobAuditingPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "extended_database_blob_auditing_policies_create_or_update",
      description: `Creates or updates an extended database's blob auditing policy via PUT ${EXTENDED_DATABASE_POLICY_PATH}.`,
      method: "PUT",
      path: EXTENDED_DATABASE_POLICY_PATH,
      operationId: "ExtendedDatabaseBlobAuditingPolicies_CreateOrUpdate",
      inputSchema: extendedDatabaseBlobAuditingPoliciesCreateOrUpdateSchema,
      handler: (input) =>
        run(
          extendedDatabaseBlobAuditingPoliciesCreateOrUpdateSchema,
          input,
          async (parsed): Promise<ExtendedDatabaseBlobAuditingPolicy> =>
            client.extendedDatabaseBlobAuditingPoliciesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
                blobAuditingPolicyName: parsed.blobAuditingPolicyName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ExtendedDatabaseBlobAuditingPolicy
            )
        ),
    },
    {
      name: "extended_server_blob_auditing_policies_get",
      description: `Gets an extended server's blob auditing policy from GET ${EXTENDED_SERVER_POLICY_PATH}.`,
      method: "GET",
      path: EXTENDED_SERVER_POLICY_PATH,
      operationId: "ExtendedServerBlobAuditingPolicies_Get",
      inputSchema: extendedServerBlobAuditingPoliciesGetSchema,
      handler: (input) =>
        run(
          extendedServerBlobAuditingPoliciesGetSchema,
          input,
          async (parsed): Promise<ExtendedServerBlobAuditingPolicy> =>
            client.extendedServerBlobAuditingPoliciesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              blobAuditingPolicyName: parsed.blobAuditingPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "extended_server_blob_auditing_policies_create_or_update",
      description: `Creates or updates an extended server's blob auditing policy via PUT ${EXTENDED_SERVER_POLICY_PATH}.`,
      method: "PUT",
      path: EXTENDED_SERVER_POLICY_PATH,
      operationId: "ExtendedServerBlobAuditingPolicies_CreateOrUpdate",
      inputSchema: extendedServerBlobAuditingPoliciesCreateOrUpdateSchema,
      handler: (input) =>
        run(
          extendedServerBlobAuditingPoliciesCreateOrUpdateSchema,
          input,
          async (parsed): Promise<ExtendedServerBlobAuditingPolicy | undefined> =>
            client.extendedServerBlobAuditingPoliciesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                blobAuditingPolicyName: parsed.blobAuditingPolicyName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ExtendedServerBlobAuditingPolicy
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { BlobAuditingPolicyName, ClientOptions };
