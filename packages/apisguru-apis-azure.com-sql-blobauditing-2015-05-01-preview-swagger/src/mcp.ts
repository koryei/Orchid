import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DatabaseBlobAuditingPolicy,
  type DatabaseBlobAuditingPolicyListResult,
  type DatabaseBlobAuditingPolicyProperties,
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

/** Semantic MCP server exposing every operation of the blob auditing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-blobauditing-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SETTINGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}" +
  "/databases/{databaseName}/auditingSettings";
const POLICY_PATH = `${SETTINGS_PATH}/{blobAuditingPolicyName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2015-05-01-preview");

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
  .describe("The name of the blob auditing policy; only 'default' is supported");

const policyPropertiesSchema = z
  .object({
    auditActionsAndGroups: z
      .array(z.string())
      .optional()
      .describe("Actions-Groups and Actions to audit"),
    isAzureMonitorTargetEnabled: z
      .boolean()
      .optional()
      .describe("Whether audit events are sent to Azure Monitor"),
    isStorageSecondaryKeyInUse: z
      .boolean()
      .optional()
      .describe("Whether storageAccountAccessKey is the storage's secondary key"),
    queueDelayMs: z
      .number()
      .int()
      .optional()
      .describe("Milliseconds that can elapse before audit actions are processed"),
    retentionDays: z.number().int().optional().describe("Number of days to keep audit logs in storage"),
    state: z
      .enum(["Enabled", "Disabled"])
      .describe("State of the policy; when Enabled, storageEndpoint or isAzureMonitorTargetEnabled is required"),
    storageAccountAccessKey: z
      .string()
      .optional()
      .describe("Identifier key of the auditing storage account"),
    storageAccountSubscriptionId: z.string().uuid().optional().describe("Blob storage subscription Id"),
    storageEndpoint: z
      .string()
      .optional()
      .describe("Blob storage endpoint, e.g. https://MyAccount.blob.core.windows.net"),
  })
  .strict();

const policySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    kind: z.string().optional().describe("Resource kind"),
    name: z.string().optional().describe("Resource name"),
    properties: policyPropertiesSchema.optional(),
    type: z.string().optional().describe("Resource type"),
  })
  .strict();

const databaseParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  databaseName: databaseNameSchema,
  apiVersion: apiVersionSchema,
};

const listByDatabaseSchema = z.object(databaseParamsShape).strict();

const getPolicySchema = z
  .object({
    ...databaseParamsShape,
    blobAuditingPolicyName: blobAuditingPolicyNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...databaseParamsShape,
    blobAuditingPolicyName: blobAuditingPolicyNameSchema,
    policy: policySchema.describe("The database blob auditing policy"),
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
      name: "database_blob_auditing_policies_list_by_database",
      description: `Lists auditing settings of a database from GET ${SETTINGS_PATH}.`,
      method: "GET",
      path: SETTINGS_PATH,
      operationId: "DatabaseBlobAuditingPolicies_ListByDatabase",
      inputSchema: listByDatabaseSchema,
      handler: (input) =>
        run(
          listByDatabaseSchema,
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
      description: `Gets a database's blob auditing policy from GET ${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "DatabaseBlobAuditingPolicies_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed): Promise<DatabaseBlobAuditingPolicy> =>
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
      description: `Creates or updates a database's blob auditing policy via PUT ${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DatabaseBlobAuditingPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DatabaseBlobAuditingPolicy> =>
          client.databaseBlobAuditingPoliciesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              blobAuditingPolicyName: parsed.blobAuditingPolicyName,
              apiVersion: parsed.apiVersion,
            },
            parsed.policy as DatabaseBlobAuditingPolicy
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

export type { ClientOptions, DatabaseBlobAuditingPolicyProperties };
