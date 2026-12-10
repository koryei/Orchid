import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureVMResourceFeatureSupportResponse,
  type BackupManagementUsageList,
  type BackupStatusResponse,
  type ClientOptions,
  type JsonObject,
  type PreValidateEnableBackupResponse,
  type ProtectionIntentResource,
  type ProtectionIntentResourceList,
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

/** Semantic MCP server exposing every operation of the Backup Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-bms-2017-07-01-swagger";
const SERVER_VERSION = "2017.7.1";

const apiVersionField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version, e.g. 2017-07-01");

const subscriptionField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");

const regionFields = {
  subscriptionId: subscriptionField,
  azureRegion: z.string().min(1).describe("Azure region to hit the API, e.g. southeastasia"),
  apiVersion: apiVersionField,
};

const vaultFields = {
  subscriptionId: subscriptionField,
  resourceGroupName: z.string().min(1).describe("Resource group holding the recovery services vault"),
  vaultName: z.string().min(1).describe("Recovery services vault name"),
  apiVersion: apiVersionField,
};

const intentFields = {
  ...vaultFields,
  fabricName: z.string().min(1).describe("Fabric name associated with the intent, e.g. Azure"),
  intentObjectName: z.string().min(1).describe("Protection intent object name"),
};

const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body forwarded verbatim to the API");

const protectionIntentValidateSchema = z
  .object({
    ...regionFields,
    body: jsonBody.describe("PreValidateEnableBackupRequest payload"),
  })
  .strict();

const backupStatusGetSchema = z
  .object({
    ...regionFields,
    body: jsonBody.describe("BackupStatusRequest payload"),
  })
  .strict();

const featureSupportValidateSchema = z
  .object({
    ...regionFields,
    body: jsonBody.describe("FeatureSupportRequest payload"),
  })
  .strict();

const protectionIntentDeleteSchema = z.object({ ...intentFields }).strict();
const protectionIntentGetSchema = z.object({ ...intentFields }).strict();

const protectionIntentCreateOrUpdateSchema = z
  .object({
    ...intentFields,
    body: jsonBody.describe("ProtectionIntentResource payload"),
  })
  .strict();

const listSchema = z
  .object({
    ...vaultFields,
    filter: z.string().optional().describe("OData filter options"),
    skipToken: z.string().optional().describe("skipToken filter"),
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "protection_intent_validate",
      description:
        "Validates whether backup can be enabled on a resource in a vault: vault capacity, already-protected VM and VM configuration. POST .../locations/{azureRegion}/backupPreValidateProtection.",
      method: "POST",
      path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupPreValidateProtection",
      operationId: "ProtectionIntent_Validate",
      inputSchema: protectionIntentValidateSchema,
      handler: (input) =>
        run(protectionIntentValidateSchema, input, async (parsed): Promise<PreValidateEnableBackupResponse> =>
          client.protectionIntentValidate(
            {
              subscriptionId: parsed.subscriptionId,
              azureRegion: parsed.azureRegion,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as JsonObject
          )
        ),
    },
    {
      name: "backup_status_get",
      description:
        "Returns the container backup status for a resource. POST .../locations/{azureRegion}/backupStatus.",
      method: "POST",
      path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupStatus",
      operationId: "BackupStatus_Get",
      inputSchema: backupStatusGetSchema,
      handler: (input) =>
        run(backupStatusGetSchema, input, async (parsed): Promise<BackupStatusResponse> =>
          client.backupStatusGet(
            {
              subscriptionId: parsed.subscriptionId,
              azureRegion: parsed.azureRegion,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as JsonObject
          )
        ),
    },
    {
      name: "feature_support_validate",
      description:
        "Validates whether a feature with the given resource properties is supported by the service. POST .../locations/{azureRegion}/backupValidateFeatures.",
      method: "POST",
      path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupValidateFeatures",
      operationId: "FeatureSupport_Validate",
      inputSchema: featureSupportValidateSchema,
      handler: (input) =>
        run(
          featureSupportValidateSchema,
          input,
          async (parsed): Promise<AzureVMResourceFeatureSupportResponse> =>
            client.featureSupportValidate(
              {
                subscriptionId: parsed.subscriptionId,
                azureRegion: parsed.azureRegion,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as JsonObject
            )
        ),
    },
    {
      name: "protection_intent_delete",
      description:
        "Removes a protection intent from an item. DELETE .../backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}.",
      method: "DELETE",
      path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}",
      operationId: "ProtectionIntent_Delete",
      inputSchema: protectionIntentDeleteSchema,
      handler: (input) =>
        run(protectionIntentDeleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.protectionIntentDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            fabricName: parsed.fabricName,
            intentObjectName: parsed.intentObjectName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "protection_intent_get",
      description:
        "Fetches the details of a protection intent item. GET .../backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}.",
      method: "GET",
      path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}",
      operationId: "ProtectionIntent_Get",
      inputSchema: protectionIntentGetSchema,
      handler: (input) =>
        run(protectionIntentGetSchema, input, async (parsed): Promise<ProtectionIntentResource> =>
          client.protectionIntentGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            fabricName: parsed.fabricName,
            intentObjectName: parsed.intentObjectName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "protection_intent_create_or_update",
      description:
        "Creates or updates a protection intent to enable backup of an item (synchronous). PUT .../backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}.",
      method: "PUT",
      path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}",
      operationId: "ProtectionIntent_CreateOrUpdate",
      inputSchema: protectionIntentCreateOrUpdateSchema,
      handler: (input) =>
        run(
          protectionIntentCreateOrUpdateSchema,
          input,
          async (parsed): Promise<ProtectionIntentResource> =>
            client.protectionIntentCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                vaultName: parsed.vaultName,
                fabricName: parsed.fabricName,
                intentObjectName: parsed.intentObjectName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as JsonObject
            )
        ),
    },
    {
      name: "backup_protection_intent_list",
      description:
        "Lists all protection intents present within a vault (pageable). GET .../backupProtectionIntents.",
      method: "GET",
      path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectionIntents",
      operationId: "BackupProtectionIntent_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ProtectionIntentResourceList> =>
          client.backupProtectionIntentList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            skipToken: parsed.skipToken,
          })
        ),
    },
    {
      name: "backup_usage_summaries_list",
      description:
        "Fetches the backup management usage summaries of a vault. GET .../backupUsageSummaries.",
      method: "GET",
      path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupUsageSummaries",
      operationId: "BackupUsageSummaries_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BackupManagementUsageList> =>
          client.backupUsageSummariesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            skipToken: parsed.skipToken,
          })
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

export type { ClientOptions };
