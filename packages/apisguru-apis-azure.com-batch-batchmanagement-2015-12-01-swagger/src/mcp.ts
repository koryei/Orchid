import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationPackage,
  type BatchAccount,
  type BatchAccountKeys,
  type BatchAccountListResult,
  type BatchLocationQuota,
  type ClientOptions,
  type ListApplicationsResult,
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

/** Semantic MCP server exposing every operation of the Azure Batch Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2015-12-01-swagger";
const SERVER_VERSION = "2015-12-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const accountName = z.string().min(3).max(24).describe("Name of the Batch account (3-24 characters)");
const applicationId = z.string().min(1).describe("Identifier of the application within the account");
const version = z.string().min(1).describe("Version of the application package");
const locationName = z.string().min(1).describe("Azure region, for example westus");

const autoStorageBaseProperties = z.object({ storageAccountId: z.string().min(1) }).strict();
const batchAccountBaseProperties = z
  .object({ autoStorage: autoStorageBaseProperties.optional() })
  .strict();
const tagsSchema = z.record(z.string());

const batchAccountCreateParameters = z
  .object({
    location: z.string().min(1).describe("The region in which to create the account"),
    properties: batchAccountBaseProperties.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();
const batchAccountUpdateParameters = z
  .object({ properties: batchAccountBaseProperties.optional(), tags: tagsSchema.optional() })
  .strict();
const batchAccountRegenerateKeyParameters = z
  .object({ keyName: z.enum(["Primary", "Secondary"]).describe("The type of account key to regenerate") })
  .strict();
const addApplicationParameters = z
  .object({
    allowUpdates: z.boolean().optional().describe("Whether packages may be overwritten with the same version"),
    displayName: z.string().optional().describe("Display name of the application"),
  })
  .strict();
const updateApplicationParameters = z
  .object({
    allowUpdates: z.boolean().optional(),
    defaultVersion: z.string().optional().describe("Package used when a client requests no version"),
    displayName: z.string().optional(),
  })
  .strict();
const activateApplicationPackageParameters = z
  .object({ format: z.string().min(1).describe("Format of the application package binary file") })
  .strict();

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId }).strict();
const locationQuotaSchema = z.object({ subscriptionId, locationName }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const accountSchema = z.object({ subscriptionId, resourceGroupName, accountName }).strict();
const accountCreateSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, body: batchAccountCreateParameters })
  .strict();
const accountUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, body: batchAccountUpdateParameters })
  .strict();
const applicationsListSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    maxresults: z.number().int().positive().optional().describe("Maximum number of items to return"),
  })
  .strict();
const applicationSchema = z.object({ subscriptionId, resourceGroupName, accountName, applicationId }).strict();
const applicationCreateSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, applicationId, body: addApplicationParameters })
  .strict();
const applicationUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, applicationId, body: updateApplicationParameters })
  .strict();
const packageSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, applicationId, version })
  .strict();
const packageActivateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    applicationId,
    version,
    body: activateApplicationPackageParameters,
  })
  .strict();
const regenerateKeySchema = z
  .object({ subscriptionId, resourceGroupName, accountName, body: batchAccountRegenerateKeyParameters })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "batch_account_list",
      description: "Gets information about the Batch accounts associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<BatchAccountListResult> =>
          client.listBatchAccounts(parsed.subscriptionId)
        ),
    },
    {
      name: "location_get_quotas",
      description: "Gets the Batch service quotas for the specified subscription at the given location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
      operationId: "Location_GetQuotas",
      inputSchema: locationQuotaSchema,
      handler: (input) =>
        run(locationQuotaSchema, input, async (parsed): Promise<BatchLocationQuota> =>
          client.getLocationQuotas(parsed.locationName, parsed.subscriptionId)
        ),
    },
    {
      name: "batch_account_list_by_resource_group",
      description: "Gets information about the Batch accounts associated within the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<BatchAccountListResult> =>
          client.listBatchAccountsByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "batch_account_delete",
      description: "Deletes the specified Batch account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> => {
          await client.deleteBatchAccount(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId);
        }),
    },
    {
      name: "batch_account_get",
      description: "Gets information about the specified Batch account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<BatchAccount> =>
          client.getBatchAccount(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId)
        ),
    },
    {
      name: "batch_account_update",
      description: "Updates the properties of an existing Batch account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Update",
      inputSchema: accountUpdateSchema,
      handler: (input) =>
        run(accountUpdateSchema, input, async (parsed): Promise<BatchAccount> =>
          client.updateBatchAccount(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "batch_account_create",
      description: "Creates a new Batch account with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Create",
      inputSchema: accountCreateSchema,
      handler: (input) =>
        run(accountCreateSchema, input, async (parsed): Promise<BatchAccount> =>
          client.createBatchAccount(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "application_list",
      description: "Lists all of the applications in the specified account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications",
      operationId: "Application_List",
      inputSchema: applicationsListSchema,
      handler: (input) =>
        run(applicationsListSchema, input, async (parsed): Promise<ListApplicationsResult> =>
          client.listApplications(
            parsed.resourceGroupName,
            parsed.accountName,
            { subscriptionId: parsed.subscriptionId, maxresults: parsed.maxresults }
          )
        ),
    },
    {
      name: "application_delete",
      description: "Deletes an application.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Delete",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<void> => {
          await client.deleteApplication(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "application_get",
      description: "Gets information about the specified application.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Get",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<Application> =>
          client.getApplication(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "application_update",
      description: "Updates settings for the specified application.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Update",
      inputSchema: applicationUpdateSchema,
      handler: (input) =>
        run(applicationUpdateSchema, input, async (parsed): Promise<void> => {
          await client.updateApplication(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "application_create",
      description: "Adds an application to the specified Batch account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Create",
      inputSchema: applicationCreateSchema,
      handler: (input) =>
        run(applicationCreateSchema, input, async (parsed): Promise<Application> =>
          client.createApplication(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.body,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "application_package_delete",
      description: "Deletes an application package record and its associated binary file.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
      operationId: "ApplicationPackage_Delete",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<void> => {
          await client.deleteApplicationPackage(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.version,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "application_package_get",
      description: "Gets information about the specified application package.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
      operationId: "ApplicationPackage_Get",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<ApplicationPackage> =>
          client.getApplicationPackage(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.version,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "application_package_create",
      description: "Creates an application package record.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
      operationId: "ApplicationPackage_Create",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<ApplicationPackage> =>
          client.createApplicationPackage(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.version,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "application_package_activate",
      description: "Activates the specified application package.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate",
      operationId: "ApplicationPackage_Activate",
      inputSchema: packageActivateSchema,
      handler: (input) =>
        run(packageActivateSchema, input, async (parsed): Promise<void> => {
          await client.activateApplicationPackage(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.applicationId,
            parsed.version,
            parsed.body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "batch_account_get_keys",
      description: "Gets the account keys for the specified Batch account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys",
      operationId: "BatchAccount_GetKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.getBatchAccountKeys(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId)
        ),
    },
    {
      name: "batch_account_regenerate_key",
      description: "Regenerates the specified account key for the Batch account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/regenerateKeys",
      operationId: "BatchAccount_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.regenerateBatchAccountKey(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "batch_account_synchronize_auto_storage_keys",
      description: "Synchronizes access keys for the auto storage account configured for the Batch account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/syncAutoStorageKeys",
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> => {
          await client.synchronizeAutoStorageKeys(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.subscriptionId
          );
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
