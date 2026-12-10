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

/** Semantic MCP server exposing every operation of the Azure Batch RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2017-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}";
const ACCOUNTS_ROOT = `${SUBSCRIPTION_ROOT}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts`;
const ACCOUNT_ROOT = `${ACCOUNTS_ROOT}/{accountName}`;
const APPLICATION_ROOT = `${ACCOUNT_ROOT}/applications/{applicationId}`;
const PACKAGE_ROOT = `${APPLICATION_ROOT}/versions/{version}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to be used with the HTTP request, e.g. 2017-01-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("A unique identifier of a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "must match ^[-\\w\\._]+$")
  .describe("The name of the resource group");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[-\w._]+$/, "must match ^[-\\w\\._]+$")
  .describe("The name of the Batch account (3-24 characters)");

const applicationIdSchema = z.string().min(1).describe("The ID of the application");

const versionSchema = z.string().min(1).describe("The version of the application package");

const tagsSchema = z.record(z.string()).describe("The user specified tags associated with the account");

const poolAllocationModeSchema = z
  .enum(["BatchService", "UserSubscription"])
  .describe("The allocation mode for creating pools in the Batch account");

const keyVaultReferenceSchema = z
  .object({
    id: z.string().min(1).describe("The resource ID of the Azure key vault"),
    url: z.string().min(1).describe("The Url of the Azure key vault"),
  })
  .strict()
  .describe("Identifies the Azure key vault associated with a Batch account");

const autoStorageBaseSchema = z
  .object({
    storageAccountId: z.string().min(1).describe("The resource ID of the storage account"),
  })
  .strict()
  .describe("The properties related to auto storage account");

const accountKeyTypeSchema = z.enum(["Primary", "Secondary"]).describe("The type of account key to regenerate");

const subscriptionParams = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupParams = {
  ...subscriptionParams,
  resourceGroupName: resourceGroupNameSchema,
};

const accountParams = {
  ...resourceGroupParams,
  accountName: accountNameSchema,
};

const applicationParams = {
  ...accountParams,
  applicationId: applicationIdSchema,
};

const packageParams = {
  ...applicationParams,
  version: versionSchema,
};

const batchAccountListSchema = z.object({ ...subscriptionParams }).strict();

const locationGetQuotasSchema = z
  .object({
    ...subscriptionParams,
    locationName: z.string().min(1).describe("The desired region for the quotas"),
  })
  .strict();

const batchAccountListByResourceGroupSchema = z.object({ ...resourceGroupParams }).strict();

const batchAccountGetSchema = z.object({ ...accountParams }).strict();

const batchAccountCreateSchema = z
  .object({
    ...accountParams,
    location: z.string().min(1).describe("The region in which to create the account"),
    tags: tagsSchema.optional(),
    autoStorage: autoStorageBaseSchema.optional(),
    keyVaultReference: keyVaultReferenceSchema.optional(),
    poolAllocationMode: poolAllocationModeSchema.optional(),
  })
  .strict();

const batchAccountUpdateSchema = z
  .object({
    ...accountParams,
    tags: tagsSchema.optional(),
    autoStorage: autoStorageBaseSchema.optional(),
  })
  .strict();

const batchAccountDeleteSchema = z.object({ ...accountParams }).strict();

const batchAccountGetKeysSchema = z.object({ ...accountParams }).strict();

const batchAccountRegenerateKeySchema = z
  .object({
    ...accountParams,
    keyName: accountKeyTypeSchema,
  })
  .strict();

const batchAccountSynchronizeAutoStorageKeysSchema = z.object({ ...accountParams }).strict();

const applicationListSchema = z
  .object({
    ...accountParams,
    maxresults: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("The maximum number of items to return in the response"),
  })
  .strict();

const applicationGetSchema = z.object({ ...applicationParams }).strict();

const applicationCreateSchema = z
  .object({
    ...applicationParams,
    allowUpdates: z
      .boolean()
      .optional()
      .describe("Whether packages within the application may be overwritten using the same version string"),
    displayName: z.string().optional().describe("The display name for the application"),
  })
  .strict();

const applicationUpdateSchema = z
  .object({
    ...applicationParams,
    allowUpdates: z
      .boolean()
      .optional()
      .describe("Whether packages within the application may be overwritten using the same version string"),
    defaultVersion: z
      .string()
      .optional()
      .describe("The package to use if a client requests the application without a version"),
    displayName: z.string().optional().describe("The display name for the application"),
  })
  .strict();

const applicationDeleteSchema = z.object({ ...applicationParams }).strict();

const applicationPackageGetSchema = z.object({ ...packageParams }).strict();

const applicationPackageCreateSchema = z.object({ ...packageParams }).strict();

const applicationPackageDeleteSchema = z.object({ ...packageParams }).strict();

const applicationPackageActivateSchema = z
  .object({
    ...packageParams,
    format: z.string().min(1).describe("The format of the application package binary file"),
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

/** Params shared by every account-scoped tool. */
interface AccountInput {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Params shared by every application-scoped tool. */
interface ApplicationInput extends AccountInput {
  applicationId: string;
}

/** Params shared by every application-package-scoped tool. */
interface PackageInput extends ApplicationInput {
  version: string;
}

function accountParamsOf(input: AccountInput): {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
} {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    accountName: input.accountName,
    apiVersion: input.apiVersion,
  };
}

function applicationParamsOf(input: ApplicationInput): {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  applicationId: string;
  apiVersion?: string;
} {
  return { ...accountParamsOf(input), applicationId: input.applicationId };
}

function packageParamsOf(input: PackageInput): {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  applicationId: string;
  version: string;
  apiVersion?: string;
} {
  return { ...applicationParamsOf(input), version: input.version };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "batch_account_list",
      description:
        "Gets information about the Batch accounts associated with the subscription from GET " +
        `${SUBSCRIPTION_ROOT}/providers/Microsoft.Batch/batchAccounts.`,
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/providers/Microsoft.Batch/batchAccounts`,
      operationId: "BatchAccount_List",
      inputSchema: batchAccountListSchema,
      handler: (input) =>
        run(
          batchAccountListSchema,
          input,
          async (parsed): Promise<BatchAccountListResult> =>
            client.batchAccountList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "location_get_quotas",
      description:
        "Gets the Batch service quotas for the specified subscription at the given location from GET " +
        `${SUBSCRIPTION_ROOT}/providers/Microsoft.Batch/locations/{locationName}/quotas.`,
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/providers/Microsoft.Batch/locations/{locationName}/quotas`,
      operationId: "Location_GetQuotas",
      inputSchema: locationGetQuotasSchema,
      handler: (input) =>
        run(
          locationGetQuotasSchema,
          input,
          async (parsed): Promise<BatchLocationQuota> =>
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
        "Gets information about the Batch accounts associated within the specified resource group from GET " +
        `${ACCOUNTS_ROOT}.`,
      method: "GET",
      path: ACCOUNTS_ROOT,
      operationId: "BatchAccount_ListByResourceGroup",
      inputSchema: batchAccountListByResourceGroupSchema,
      handler: (input) =>
        run(
          batchAccountListByResourceGroupSchema,
          input,
          async (parsed): Promise<BatchAccountListResult> =>
            client.batchAccountListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "batch_account_get",
      description: `Gets information about the specified Batch account from GET ${ACCOUNT_ROOT}.`,
      method: "GET",
      path: ACCOUNT_ROOT,
      operationId: "BatchAccount_Get",
      inputSchema: batchAccountGetSchema,
      handler: (input) =>
        run(
          batchAccountGetSchema,
          input,
          async (parsed): Promise<BatchAccount> => client.batchAccountGet(accountParamsOf(parsed))
        ),
    },
    {
      name: "batch_account_create",
      description:
        "Creates a new Batch account with the specified parameters; existing accounts cannot be updated " +
        `with this API from PUT ${ACCOUNT_ROOT}.`,
      method: "PUT",
      path: ACCOUNT_ROOT,
      operationId: "BatchAccount_Create",
      inputSchema: batchAccountCreateSchema,
      handler: (input) =>
        run(
          batchAccountCreateSchema,
          input,
          async (parsed): Promise<BatchAccount> =>
            client.batchAccountCreate(accountParamsOf(parsed), {
              location: parsed.location,
              tags: parsed.tags,
              properties: {
                autoStorage: parsed.autoStorage,
                keyVaultReference: parsed.keyVaultReference,
                poolAllocationMode: parsed.poolAllocationMode,
              },
            })
        ),
    },
    {
      name: "batch_account_update",
      description: `Updates the properties of an existing Batch account from PATCH ${ACCOUNT_ROOT}.`,
      method: "PATCH",
      path: ACCOUNT_ROOT,
      operationId: "BatchAccount_Update",
      inputSchema: batchAccountUpdateSchema,
      handler: (input) =>
        run(
          batchAccountUpdateSchema,
          input,
          async (parsed): Promise<BatchAccount> =>
            client.batchAccountUpdate(accountParamsOf(parsed), {
              tags: parsed.tags,
              properties: { autoStorage: parsed.autoStorage },
            })
        ),
    },
    {
      name: "batch_account_delete",
      description: `Deletes the specified Batch account from DELETE ${ACCOUNT_ROOT}.`,
      method: "DELETE",
      path: ACCOUNT_ROOT,
      operationId: "BatchAccount_Delete",
      inputSchema: batchAccountDeleteSchema,
      handler: (input) =>
        run(batchAccountDeleteSchema, input, async (parsed): Promise<void> =>
          client.batchAccountDelete(accountParamsOf(parsed))
        ),
    },
    {
      name: "batch_account_get_keys",
      description:
        "Gets the account keys for the specified Batch account from POST " +
        `${ACCOUNT_ROOT}/listKeys; applies only to accounts created with a poolAllocationMode of "BatchService".`,
      method: "POST",
      path: `${ACCOUNT_ROOT}/listKeys`,
      operationId: "BatchAccount_GetKeys",
      inputSchema: batchAccountGetKeysSchema,
      handler: (input) =>
        run(
          batchAccountGetKeysSchema,
          input,
          async (parsed): Promise<BatchAccountKeys> => client.batchAccountGetKeys(accountParamsOf(parsed))
        ),
    },
    {
      name: "batch_account_regenerate_key",
      description: `Regenerates the specified account key for the Batch account from POST ${ACCOUNT_ROOT}/regenerateKeys.`,
      method: "POST",
      path: `${ACCOUNT_ROOT}/regenerateKeys`,
      operationId: "BatchAccount_RegenerateKey",
      inputSchema: batchAccountRegenerateKeySchema,
      handler: (input) =>
        run(
          batchAccountRegenerateKeySchema,
          input,
          async (parsed): Promise<BatchAccountKeys> =>
            client.batchAccountRegenerateKey(accountParamsOf(parsed), { keyName: parsed.keyName })
        ),
    },
    {
      name: "batch_account_synchronize_auto_storage_keys",
      description:
        "Synchronizes access keys for the auto storage account configured for the specified Batch account from POST " +
        `${ACCOUNT_ROOT}/syncAutoStorageKeys.`,
      method: "POST",
      path: `${ACCOUNT_ROOT}/syncAutoStorageKeys`,
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      inputSchema: batchAccountSynchronizeAutoStorageKeysSchema,
      handler: (input) =>
        run(batchAccountSynchronizeAutoStorageKeysSchema, input, async (parsed): Promise<void> =>
          client.batchAccountSynchronizeAutoStorageKeys(accountParamsOf(parsed))
        ),
    },
    {
      name: "application_list",
      description: `Lists all of the applications in the specified account from GET ${ACCOUNT_ROOT}/applications.`,
      method: "GET",
      path: `${ACCOUNT_ROOT}/applications`,
      operationId: "Application_List",
      inputSchema: applicationListSchema,
      handler: (input) =>
        run(
          applicationListSchema,
          input,
          async (parsed): Promise<ListApplicationsResult> =>
            client.applicationList({ ...accountParamsOf(parsed), maxresults: parsed.maxresults })
        ),
    },
    {
      name: "application_get",
      description: `Gets information about the specified application from GET ${APPLICATION_ROOT}.`,
      method: "GET",
      path: APPLICATION_ROOT,
      operationId: "Application_Get",
      inputSchema: applicationGetSchema,
      handler: (input) =>
        run(
          applicationGetSchema,
          input,
          async (parsed): Promise<Application> => client.applicationGet(applicationParamsOf(parsed))
        ),
    },
    {
      name: "application_create",
      description: `Adds an application to the specified Batch account from PUT ${APPLICATION_ROOT}.`,
      method: "PUT",
      path: APPLICATION_ROOT,
      operationId: "Application_Create",
      inputSchema: applicationCreateSchema,
      handler: (input) =>
        run(
          applicationCreateSchema,
          input,
          async (parsed): Promise<Application> =>
            client.applicationCreate(applicationParamsOf(parsed), {
              allowUpdates: parsed.allowUpdates,
              displayName: parsed.displayName,
            })
        ),
    },
    {
      name: "application_update",
      description: `Updates settings for the specified application from PATCH ${APPLICATION_ROOT}.`,
      method: "PATCH",
      path: APPLICATION_ROOT,
      operationId: "Application_Update",
      inputSchema: applicationUpdateSchema,
      handler: (input) =>
        run(applicationUpdateSchema, input, async (parsed): Promise<void> =>
          client.applicationUpdate(applicationParamsOf(parsed), {
            allowUpdates: parsed.allowUpdates,
            defaultVersion: parsed.defaultVersion,
            displayName: parsed.displayName,
          })
        ),
    },
    {
      name: "application_delete",
      description: `Deletes an application from DELETE ${APPLICATION_ROOT}.`,
      method: "DELETE",
      path: APPLICATION_ROOT,
      operationId: "Application_Delete",
      inputSchema: applicationDeleteSchema,
      handler: (input) =>
        run(applicationDeleteSchema, input, async (parsed): Promise<void> =>
          client.applicationDelete(applicationParamsOf(parsed))
        ),
    },
    {
      name: "application_package_get",
      description: `Gets information about the specified application package from GET ${PACKAGE_ROOT}.`,
      method: "GET",
      path: PACKAGE_ROOT,
      operationId: "ApplicationPackage_Get",
      inputSchema: applicationPackageGetSchema,
      handler: (input) =>
        run(
          applicationPackageGetSchema,
          input,
          async (parsed): Promise<ApplicationPackage> => client.applicationPackageGet(packageParamsOf(parsed))
        ),
    },
    {
      name: "application_package_create",
      description: `Creates an application package record from PUT ${PACKAGE_ROOT}.`,
      method: "PUT",
      path: PACKAGE_ROOT,
      operationId: "ApplicationPackage_Create",
      inputSchema: applicationPackageCreateSchema,
      handler: (input) =>
        run(
          applicationPackageCreateSchema,
          input,
          async (parsed): Promise<ApplicationPackage> => client.applicationPackageCreate(packageParamsOf(parsed))
        ),
    },
    {
      name: "application_package_delete",
      description:
        "Deletes an application package record and its associated binary file from DELETE " + `${PACKAGE_ROOT}.`,
      method: "DELETE",
      path: PACKAGE_ROOT,
      operationId: "ApplicationPackage_Delete",
      inputSchema: applicationPackageDeleteSchema,
      handler: (input) =>
        run(applicationPackageDeleteSchema, input, async (parsed): Promise<void> =>
          client.applicationPackageDelete(packageParamsOf(parsed))
        ),
    },
    {
      name: "application_package_activate",
      description: `Activates the specified application package from POST ${PACKAGE_ROOT}/activate.`,
      method: "POST",
      path: `${PACKAGE_ROOT}/activate`,
      operationId: "ApplicationPackage_Activate",
      inputSchema: applicationPackageActivateSchema,
      handler: (input) =>
        run(applicationPackageActivateSchema, input, async (parsed): Promise<void> =>
          client.applicationPackageActivate(packageParamsOf(parsed), { format: parsed.format })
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
