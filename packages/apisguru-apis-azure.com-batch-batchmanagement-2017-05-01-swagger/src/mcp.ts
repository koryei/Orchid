import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActivateApplicationPackageParameters,
  type Application,
  type ApplicationCreateParameters,
  type ApplicationPackage,
  type ApplicationUpdateParameters,
  type BatchAccount,
  type BatchAccountCreateParameters,
  type BatchAccountKeys,
  type BatchAccountListResult,
  type BatchAccountRegenerateKeyParameters,
  type BatchAccountUpdateParameters,
  type BatchLocationQuota,
  type CheckNameAvailabilityParameters,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ListApplicationsResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Batch management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2017-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const P_OPERATIONS = "/providers/Microsoft.Batch/operations";
const P_ACCOUNTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts";
const P_CHECK_NAME =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability";
const P_QUOTAS = "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas";
const P_RG_ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts";
const P_ACCOUNT = `${P_RG_ACCOUNTS}/{accountName}`;
const P_APPLICATIONS = `${P_ACCOUNT}/applications`;
const P_APPLICATION = `${P_APPLICATIONS}/{applicationId}`;
const P_VERSION = `${P_APPLICATION}/versions/{version}`;
const P_ACTIVATE = `${P_VERSION}/activate`;
const P_LIST_KEYS = `${P_ACCOUNT}/listKeys`;
const P_REGENERATE_KEYS = `${P_ACCOUNT}/regenerateKeys`;
const P_SYNC_KEYS = `${P_ACCOUNT}/syncAutoStorageKeys`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to be used with the HTTP request, e.g. 2017-05-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription ID (GUID-formatted string)");

const locationNameSchema = z
  .string()
  .min(1)
  .describe("The region used for the operation, e.g. japaneast");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the Batch account");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the Batch account (3-24 characters)");

const applicationIdSchema = z.string().min(1).describe("The ID of the application");

const versionSchema = z.string().min(1).describe("The version of the application");

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("The user-specified tags associated with the account");

const autoStorageSchema = z
  .object({
    storageAccountId: z.string().min(1).describe("The resource ID of the storage account"),
  })
  .strict();

const keyVaultReferenceSchema = z
  .object({
    id: z.string().min(1).describe("The resource ID of the Azure key vault"),
    url: z.string().min(1).describe("The URL of the Azure key vault"),
  })
  .strict();

const poolAllocationModeSchema = z
  .enum(["BatchService", "UserSubscription"])
  .describe("The allocation mode for creating pools in the Batch account");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    applicationId: applicationIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const packageSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    applicationId: applicationIdSchema,
    version: versionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    location: z.string().min(1).describe("The region in which to create the account"),
    tags: tagsSchema.optional(),
    autoStorage: autoStorageSchema.optional(),
    keyVaultReference: keyVaultReferenceSchema.optional(),
    poolAllocationMode: poolAllocationModeSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    tags: tagsSchema.optional(),
    autoStorage: autoStorageSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    name: z.string().min(1).describe("The name to check for availability"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    keyName: z.enum(["Primary", "Secondary"]).describe("The type of account key to regenerate"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const listApplicationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    maxresults: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("The maximum number of items to return in the response"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createApplicationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    applicationId: applicationIdSchema,
    allowUpdates: z.boolean().optional().describe("Whether packages may be overwritten"),
    displayName: z.string().optional().describe("The display name for the application"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateApplicationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    applicationId: applicationIdSchema,
    allowUpdates: z.boolean().optional().describe("Whether packages may be overwritten"),
    displayName: z.string().optional().describe("The display name for the application"),
    defaultVersion: z.string().optional().describe("The default package version"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const activatePackageSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    applicationId: applicationIdSchema,
    version: versionSchema,
    format: z.string().min(1).describe("The format of the application package binary file"),
    apiVersion: apiVersionSchema,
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
      name: "operations_list",
      description:
        "Lists available operations for the Microsoft.Batch provider from GET " + `${P_OPERATIONS}.`,
      method: "GET",
      path: P_OPERATIONS,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "batch_account_list",
      description:
        "Gets information about the Batch accounts associated with the subscription from GET " +
        `${P_ACCOUNTS}.`,
      method: "GET",
      path: P_ACCOUNTS,
      operationId: "BatchAccount_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<BatchAccountListResult> =>
          client.batchAccountList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "location_check_name_availability",
      description:
        "Checks whether the Batch account name is available in the specified region from POST " +
        `${P_CHECK_NAME}.`,
      method: "POST",
      path: P_CHECK_NAME,
      operationId: "Location_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailabilityParameters = {
            name: parsed.name,
            type: "Microsoft.Batch/batchAccounts",
          };
          return client.locationCheckNameAvailability(
            {
              subscriptionId: parsed.subscriptionId,
              locationName: parsed.locationName,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "location_get_quotas",
      description:
        "Gets the Batch service quotas for the specified subscription at the given location from GET " +
        `${P_QUOTAS}.`,
      method: "GET",
      path: P_QUOTAS,
      operationId: "Location_GetQuotas",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<BatchLocationQuota> =>
          client.locationGetQuotas({
            subscriptionId: parsed.subscriptionId,
            locationName: parsed.locationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "batch_account_list_by_resource_group",
      description:
        "Gets information about the Batch accounts associated with the specified resource group from GET " +
        `${P_RG_ACCOUNTS}.`,
      method: "GET",
      path: P_RG_ACCOUNTS,
      operationId: "BatchAccount_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<BatchAccountListResult> =>
          client.batchAccountListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "batch_account_delete",
      description: `Deletes the specified Batch account from DELETE ${P_ACCOUNT}.`,
      method: "DELETE",
      path: P_ACCOUNT,
      operationId: "BatchAccount_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> =>
          client.batchAccountDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "batch_account_get",
      description: `Gets information about the specified Batch account from GET ${P_ACCOUNT}.`,
      method: "GET",
      path: P_ACCOUNT,
      operationId: "BatchAccount_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<BatchAccount> =>
          client.batchAccountGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "batch_account_update",
      description: `Updates the properties of an existing Batch account from PATCH ${P_ACCOUNT}.`,
      method: "PATCH",
      path: P_ACCOUNT,
      operationId: "BatchAccount_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed): Promise<BatchAccount> => {
          const body: BatchAccountUpdateParameters = {
            tags: parsed.tags,
            properties:
              parsed.autoStorage === undefined ? undefined : { autoStorage: parsed.autoStorage },
          };
          return client.batchAccountUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "batch_account_create",
      description: `Creates a new Batch account with the specified parameters from PUT ${P_ACCOUNT}.`,
      method: "PUT",
      path: P_ACCOUNT,
      operationId: "BatchAccount_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed): Promise<BatchAccount | undefined> => {
          const body: BatchAccountCreateParameters = {
            location: parsed.location,
            tags: parsed.tags,
            properties: {
              autoStorage: parsed.autoStorage,
              keyVaultReference: parsed.keyVaultReference,
              poolAllocationMode: parsed.poolAllocationMode,
            },
          };
          return client.batchAccountCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "application_list",
      description:
        "Lists all of the applications in the specified account from GET " + `${P_APPLICATIONS}.`,
      method: "GET",
      path: P_APPLICATIONS,
      operationId: "Application_List",
      inputSchema: listApplicationsSchema,
      handler: (input) =>
        run(listApplicationsSchema, input, async (parsed): Promise<ListApplicationsResult> =>
          client.applicationList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            maxresults: parsed.maxresults,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_delete",
      description: `Deletes an application from DELETE ${P_APPLICATION}.`,
      method: "DELETE",
      path: P_APPLICATION,
      operationId: "Application_Delete",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<void> =>
          client.applicationDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_get",
      description: `Gets information about the specified application from GET ${P_APPLICATION}.`,
      method: "GET",
      path: P_APPLICATION,
      operationId: "Application_Get",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<Application> =>
          client.applicationGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_update",
      description: `Updates settings for the specified application from PATCH ${P_APPLICATION}.`,
      method: "PATCH",
      path: P_APPLICATION,
      operationId: "Application_Update",
      inputSchema: updateApplicationSchema,
      handler: (input) =>
        run(updateApplicationSchema, input, async (parsed): Promise<void> => {
          const body: ApplicationUpdateParameters = {
            allowUpdates: parsed.allowUpdates,
            displayName: parsed.displayName,
            defaultVersion: parsed.defaultVersion,
          };
          return client.applicationUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationId: parsed.applicationId,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "application_create",
      description: `Adds an application to the specified Batch account from PUT ${P_APPLICATION}.`,
      method: "PUT",
      path: P_APPLICATION,
      operationId: "Application_Create",
      inputSchema: createApplicationSchema,
      handler: (input) =>
        run(createApplicationSchema, input, async (parsed): Promise<Application> => {
          const body: ApplicationCreateParameters = {
            allowUpdates: parsed.allowUpdates,
            displayName: parsed.displayName,
          };
          return client.applicationCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationId: parsed.applicationId,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "application_package_delete",
      description:
        "Deletes an application package record and its associated binary file from DELETE " +
        `${P_VERSION}.`,
      method: "DELETE",
      path: P_VERSION,
      operationId: "ApplicationPackage_Delete",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<void> =>
          client.applicationPackageDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            applicationId: parsed.applicationId,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_package_get",
      description:
        "Gets information about the specified application package from GET " + `${P_VERSION}.`,
      method: "GET",
      path: P_VERSION,
      operationId: "ApplicationPackage_Get",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            applicationId: parsed.applicationId,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_package_create",
      description: `Creates an application package record from PUT ${P_VERSION}.`,
      method: "PUT",
      path: P_VERSION,
      operationId: "ApplicationPackage_Create",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            applicationId: parsed.applicationId,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_package_activate",
      description: `Activates the specified application package from POST ${P_ACTIVATE}.`,
      method: "POST",
      path: P_ACTIVATE,
      operationId: "ApplicationPackage_Activate",
      inputSchema: activatePackageSchema,
      handler: (input) =>
        run(activatePackageSchema, input, async (parsed): Promise<void> => {
          const body: ActivateApplicationPackageParameters = { format: parsed.format };
          return client.applicationPackageActivate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationId: parsed.applicationId,
              version: parsed.version,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "batch_account_get_keys",
      description:
        "Gets the account keys for the specified Batch account from POST " + `${P_LIST_KEYS}.`,
      method: "POST",
      path: P_LIST_KEYS,
      operationId: "BatchAccount_GetKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.batchAccountGetKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "batch_account_regenerate_key",
      description:
        "Regenerates the specified account key for the Batch account from POST " +
        `${P_REGENERATE_KEYS}.`,
      method: "POST",
      path: P_REGENERATE_KEYS,
      operationId: "BatchAccount_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<BatchAccountKeys> => {
          const body: BatchAccountRegenerateKeyParameters = { keyName: parsed.keyName };
          return client.batchAccountRegenerateKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
            },
            body
          );
        }),
    },
    {
      name: "batch_account_synchronize_auto_storage_keys",
      description:
        "Synchronizes access keys for the auto-storage account configured for the specified Batch account from POST " +
        `${P_SYNC_KEYS}.`,
      method: "POST",
      path: P_SYNC_KEYS,
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> =>
          client.batchAccountSynchronizeAutoStorageKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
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
