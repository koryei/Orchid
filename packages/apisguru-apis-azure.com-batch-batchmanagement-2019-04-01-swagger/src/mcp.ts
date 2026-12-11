import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationPackage,
  type BatchAccount,
  type BatchAccountCreateParameters,
  type BatchAccountKeys,
  type BatchAccountRegenerateKeyParameters,
  type BatchAccountUpdateParameters,
  type BatchLocationQuota,
  type Certificate,
  type CertificateCreateOrUpdateParameters,
  type CheckNameAvailabilityParameters,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ListResult,
  type OperationListResult,
  type Pool,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Batch Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}";
const APPLICATION_PATH = `${ACCOUNT_PATH}/applications/{applicationName}`;
const PACKAGE_PATH = `${APPLICATION_PATH}/versions/{versionName}`;
const CERTIFICATE_PATH = `${ACCOUNT_PATH}/certificates/{certificateName}`;
const POOL_PATH = `${ACCOUNT_PATH}/pools/{poolName}`;

const subscription = z.string().min(1).describe("The Azure subscription ID (GUID-formatted string).");
const resourceGroup = z.string().min(1).describe("The name of the resource group that contains the Batch account.");
const accountName = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[-\w._]+$/)
  .describe("The Batch account name, unique within its region (3-24 lowercase letters and digits).");
const applicationName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The application name, unique within the account.");
const versionName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/)
  .describe("The application package version.");
const certificateName = z
  .string()
  .min(5)
  .max(45)
  .regex(/^[\w]+-[\w]+$/)
  .describe("Certificate identifier: algorithm and thumbprint separated by a dash, e.g. SHA1-a3d1c5.");
const poolName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The pool name, unique within the account.");
const locationName = z.string().min(1).describe("The Azure region, e.g. japaneast.");
const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe('Entity state (ETag) of the resource; "*" applies the operation unconditionally.');
const ifNoneMatch = z
  .string()
  .min(1)
  .optional()
  .describe('Set to "*" to allow creation only when the resource does not already exist.');

const accountScope = {
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  accountName,
};

const applicationScope = { ...accountScope, applicationName };
const packageScope = { ...applicationScope, versionName };
const certificateScope = { ...accountScope, certificateName };
const poolScope = { ...accountScope, poolName };

const listFields = {
  maxresults: z.number().int().positive().optional().describe("The maximum number of items to return in the response."),
  select: z
    .string()
    .min(1)
    .optional()
    .describe('Comma separated list of properties to return, e.g. "properties/provisioningState".'),
  filter: z.string().min(1).optional().describe("OData filter expression."),
};

const emptySchema = z.object({}).strict();
const operationsListSchema = z.object({}).strict();
const subscriptionScopeSchema = z.object({ subscriptionId: subscription }).strict();
const locationScopeSchema = z.object({ subscriptionId: subscription, locationName }).strict();
const resourceGroupScopeSchema = z.object({ subscriptionId: subscription, resourceGroupName: resourceGroup }).strict();

const accountGetSchema = z.object({ ...accountScope, ifMatch, ifNoneMatch }).strict();
const accountDeleteSchema = z.object({ ...accountScope, ifMatch, ifNoneMatch }).strict();
const accountListChildrenSchema = z.object({ ...accountScope, ...listFields }).strict();

const checkNameAvailabilityBody = z
  .object({
    name: z.string().min(1).describe("The name to check for availability."),
    type: z
      .literal("Microsoft.Batch/batchAccounts")
      .describe("The resource type, which must be Microsoft.Batch/batchAccounts."),
  })
  .strict();

const accountCreateBody = z
  .object({
    location: z.string().min(1).describe("The region in which to create the account."),
    tags: z.record(z.string()).optional().describe("User-specified tags associated with the account."),
    properties: z
      .object({
        autoStorage: z
          .object({ storageAccountId: z.string().min(1).describe("The resource ID of the storage account.") })
          .strict()
          .optional(),
        keyVaultReference: z
          .object({
            id: z.string().min(1).describe("The resource ID of the Azure key vault."),
            url: z.string().min(1).describe("The URL of the Azure key vault."),
          })
          .strict()
          .optional(),
        poolAllocationMode: z.enum(["BatchService", "UserSubscription"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const accountUpdateBody = z
  .object({
    tags: z.record(z.string()).optional().describe("User-specified tags associated with the account."),
    properties: z
      .object({
        autoStorage: z
          .object({ storageAccountId: z.string().min(1).describe("The resource ID of the storage account.") })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const regenerateKeyBody = z
  .object({ keyName: z.enum(["Primary", "Secondary"]).describe("The type of account key to regenerate.") })
  .strict();

const applicationBody = z
  .object({
    properties: z
      .object({
        allowUpdates: z.boolean().optional(),
        defaultVersion: z.string().optional(),
        displayName: z.string().optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const activatePackageBody = z
  .object({ format: z.string().min(1).describe("The format of the application package binary file (zip).") })
  .strict();

const applicationPackageBody = z
  .object({
    properties: z
      .object({
        format: z.string().optional(),
        storageUrl: z.string().optional(),
        storageUrlExpiry: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateBody = z
  .object({
    properties: z
      .object({
        data: z.string().min(1).describe("The base64-encoded contents of the certificate (max 10KB)."),
        password: z.string().optional().describe("Required when the certificate format is Pfx."),
        format: z.enum(["Pfx", "Cer"]).optional(),
        thumbprint: z.string().optional(),
        thumbprintAlgorithm: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const poolBody = z
  .record(z.unknown())
  .describe(
    "Azure Batch pool resource payload: vmSize, displayName, deploymentConfiguration, scaleSettings, startTask, networkConfiguration, metadata, userAccounts and related properties."
  );

function asBody<T>(value: unknown): T {
  return value as T;
}

function requestOptions(input: { ifMatch?: string | undefined; ifNoneMatch?: string | undefined }): RequestOptions {
  return { ifMatch: input.ifMatch, ifNoneMatch: input.ifNoneMatch };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "operations_list",
      description: "Lists available operations for the Microsoft.Batch resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Batch/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "batch_account_list",
      description: "Gets information about the Batch accounts associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<ListResult<BatchAccount>> =>
          client.batchAccountList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "location_check_name_availability",
      description: "Checks whether a Batch account name is available in the specified region.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability",
      operationId: "Location_CheckNameAvailability",
      inputSchema: z.object({ ...locationScopeSchema.shape, ...checkNameAvailabilityBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...locationScopeSchema.shape, ...checkNameAvailabilityBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<CheckNameAvailabilityResult> =>
          client.locationCheckNameAvailability(
            { subscriptionId: parsed.subscriptionId, locationName: parsed.locationName },
            { name: parsed.name, type: parsed.type } satisfies CheckNameAvailabilityParameters
          )
        );
      },
    },
    {
      name: "location_get_quotas",
      description: "Gets the Batch service quotas for the subscription at the given location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
      operationId: "Location_GetQuotas",
      inputSchema: locationScopeSchema,
      handler: (input) =>
        run(locationScopeSchema, input, async (parsed): Promise<BatchLocationQuota> =>
          client.locationGetQuotas({ subscriptionId: parsed.subscriptionId, locationName: parsed.locationName })
        ),
    },
    {
      name: "batch_account_list_by_resource_group",
      description: "Gets information about the Batch accounts associated with the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ListResult<BatchAccount>> =>
          client.batchAccountListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "batch_account_delete",
      description: "Deletes the specified Batch account.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Delete",
      inputSchema: accountDeleteSchema,
      handler: (input) =>
        run(accountDeleteSchema, input, async (parsed): Promise<void> =>
          client.batchAccountDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "batch_account_get",
      description: "Gets information about the specified Batch account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Get",
      inputSchema: accountGetSchema,
      handler: (input) =>
        run(accountGetSchema, input, async (parsed): Promise<BatchAccount> =>
          client.batchAccountGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "batch_account_update",
      description: "Updates the properties of an existing Batch account.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Update",
      inputSchema: z.object({ ...accountScope, ifMatch, ifNoneMatch, ...accountUpdateBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...accountScope, ifMatch, ifNoneMatch, ...accountUpdateBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<BatchAccount> =>
          client.batchAccountUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { tags: parsed.tags, properties: parsed.properties } satisfies BatchAccountUpdateParameters,
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "batch_account_create",
      description: "Creates a new Batch account with the specified parameters in the resource group.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Create",
      inputSchema: z.object({ ...accountScope, ifMatch, ifNoneMatch, ...accountCreateBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...accountScope, ifMatch, ifNoneMatch, ...accountCreateBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<BatchAccount> =>
          client.batchAccountCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            {
              location: parsed.location,
              tags: parsed.tags,
              properties: parsed.properties,
            } satisfies BatchAccountCreateParameters,
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_list",
      description: "Lists all of the applications in the specified Batch account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/applications`,
      operationId: "Application_List",
      inputSchema: accountListChildrenSchema,
      handler: (input) =>
        run(accountListChildrenSchema, input, async (parsed): Promise<ListResult<Application>> =>
          client.applicationList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { maxresults: parsed.maxresults, select: parsed.select, filter: parsed.filter }
          )
        ),
    },
    {
      name: "application_delete",
      description: "Deletes an application from the Batch account.",
      method: "DELETE",
      path: APPLICATION_PATH,
      operationId: "Application_Delete",
      inputSchema: z.object({ ...applicationScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...applicationScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<void> =>
          client.applicationDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_get",
      description: "Gets information about the specified application.",
      method: "GET",
      path: APPLICATION_PATH,
      operationId: "Application_Get",
      inputSchema: z.object({ ...applicationScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...applicationScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<Application> =>
          client.applicationGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_update",
      description: "Updates settings for the specified application.",
      method: "PATCH",
      path: APPLICATION_PATH,
      operationId: "Application_Update",
      inputSchema: z.object({ ...applicationScope, ifMatch, ifNoneMatch, ...applicationBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...applicationScope, ifMatch, ifNoneMatch, ...applicationBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<Application> =>
          client.applicationUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
            },
            asBody<Application>({ properties: parsed.properties, tags: parsed.tags }),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_create",
      description: "Adds an application to the specified Batch account.",
      method: "PUT",
      path: APPLICATION_PATH,
      operationId: "Application_Create",
      inputSchema: z.object({ ...applicationScope, ifMatch, ifNoneMatch, ...applicationBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...applicationScope, ifMatch, ifNoneMatch, ...applicationBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<Application> =>
          client.applicationCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
            },
            asBody<Application>({ properties: parsed.properties, tags: parsed.tags }),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_package_list",
      description: "Lists all of the application packages in the specified application.",
      method: "GET",
      path: `${APPLICATION_PATH}/versions`,
      operationId: "ApplicationPackage_List",
      inputSchema: z.object({ ...applicationScope, ...listFields }).strict(),
      handler: (input) => {
        const schema = z.object({ ...applicationScope, ...listFields }).strict();
        return run(schema, input, async (parsed): Promise<ListResult<ApplicationPackage>> =>
          client.applicationPackageList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
            },
            { maxresults: parsed.maxresults, select: parsed.select, filter: parsed.filter }
          )
        );
      },
    },
    {
      name: "application_package_delete",
      description: "Deletes an application package record and its associated binary file.",
      method: "DELETE",
      path: PACKAGE_PATH,
      operationId: "ApplicationPackage_Delete",
      inputSchema: z.object({ ...packageScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...packageScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<void> =>
          client.applicationPackageDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
              versionName: parsed.versionName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_package_get",
      description: "Gets information about the specified application package.",
      method: "GET",
      path: PACKAGE_PATH,
      operationId: "ApplicationPackage_Get",
      inputSchema: z.object({ ...packageScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...packageScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
              versionName: parsed.versionName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_package_create",
      description: "Creates an application package record.",
      method: "PUT",
      path: PACKAGE_PATH,
      operationId: "ApplicationPackage_Create",
      inputSchema: z.object({ ...packageScope, ifMatch, ifNoneMatch, ...applicationPackageBody.shape }).strict(),
      handler: (input) => {
        const schema = z
          .object({ ...packageScope, ifMatch, ifNoneMatch, ...applicationPackageBody.shape })
          .strict();
        return run(schema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
              versionName: parsed.versionName,
            },
            asBody<ApplicationPackage>({ properties: parsed.properties }),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "application_package_activate",
      description: "Activates the specified application package.",
      method: "POST",
      path: `${PACKAGE_PATH}/activate`,
      operationId: "ApplicationPackage_Activate",
      inputSchema: z.object({ ...packageScope, ...activatePackageBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...packageScope, ...activatePackageBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageActivate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              applicationName: parsed.applicationName,
              versionName: parsed.versionName,
            },
            { format: parsed.format },
            {}
          )
        );
      },
    },
    {
      name: "certificate_list_by_batch_account",
      description: "Lists all of the certificates in the specified Batch account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/certificates`,
      operationId: "Certificate_ListByBatchAccount",
      inputSchema: accountListChildrenSchema,
      handler: (input) =>
        run(accountListChildrenSchema, input, async (parsed): Promise<ListResult<Certificate>> =>
          client.certificateListByBatchAccount(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { maxresults: parsed.maxresults, select: parsed.select, filter: parsed.filter }
          )
        ),
    },
    {
      name: "certificate_delete",
      description: "Deletes the specified certificate from the Batch account.",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: z.object({ ...certificateScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...certificateScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<void> =>
          client.certificateDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              certificateName: parsed.certificateName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "certificate_get",
      description: "Gets information about the specified certificate.",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: z.object({ ...certificateScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...certificateScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<Certificate> =>
          client.certificateGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              certificateName: parsed.certificateName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "certificate_update",
      description: "Updates the properties of an existing certificate.",
      method: "PATCH",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Update",
      inputSchema: z.object({ ...certificateScope, ifMatch, ifNoneMatch, ...certificateBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...certificateScope, ifMatch, ifNoneMatch, ...certificateBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<Certificate> =>
          client.certificateUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              certificateName: parsed.certificateName,
            },
            asBody<CertificateCreateOrUpdateParameters>({ properties: parsed.properties }),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "certificate_create",
      description: "Creates a new certificate inside the specified Batch account.",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Create",
      inputSchema: z.object({ ...certificateScope, ifMatch, ifNoneMatch, ...certificateBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...certificateScope, ifMatch, ifNoneMatch, ...certificateBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<Certificate> =>
          client.certificateCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              certificateName: parsed.certificateName,
            },
            asBody<CertificateCreateOrUpdateParameters>({ properties: parsed.properties }),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "certificate_cancel_deletion",
      description:
        "Cancels a failed deletion of a certificate, setting its status back to active when it is still in use.",
      method: "POST",
      path: `${CERTIFICATE_PATH}/cancelDelete`,
      operationId: "Certificate_CancelDeletion",
      inputSchema: z.object({ ...certificateScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...certificateScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<Certificate> =>
          client.certificateCancelDeletion(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              certificateName: parsed.certificateName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "batch_account_get_keys",
      description: "Gets the account keys for the specified Batch account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "BatchAccount_GetKeys",
      inputSchema: z.object({ ...accountScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...accountScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.batchAccountGetKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "pool_list_by_batch_account",
      description: "Lists all of the pools in the specified Batch account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/pools`,
      operationId: "Pool_ListByBatchAccount",
      inputSchema: accountListChildrenSchema,
      handler: (input) =>
        run(accountListChildrenSchema, input, async (parsed): Promise<ListResult<Pool>> =>
          client.poolListByBatchAccount(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { maxresults: parsed.maxresults, select: parsed.select, filter: parsed.filter }
          )
        ),
    },
    {
      name: "pool_delete",
      description: "Deletes the specified pool.",
      method: "DELETE",
      path: POOL_PATH,
      operationId: "Pool_Delete",
      inputSchema: z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<void> =>
          client.poolDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              poolName: parsed.poolName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "pool_get",
      description: "Gets information about the specified pool.",
      method: "GET",
      path: POOL_PATH,
      operationId: "Pool_Get",
      inputSchema: z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<Pool> =>
          client.poolGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              poolName: parsed.poolName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "pool_update",
      description: "Updates the properties of an existing pool; supplied properties are replaced, others unchanged.",
      method: "PATCH",
      path: POOL_PATH,
      operationId: "Pool_Update",
      inputSchema: z.object({ ...poolScope, ifMatch, ifNoneMatch, body: poolBody }).strict(),
      handler: (input) => {
        const schema = z.object({ ...poolScope, ifMatch, ifNoneMatch, body: poolBody }).strict();
        return run(schema, input, async (parsed): Promise<Pool> =>
          client.poolUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              poolName: parsed.poolName,
            },
            asBody<Pool>(parsed.body),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "pool_create",
      description: "Creates a new pool inside the specified Batch account.",
      method: "PUT",
      path: POOL_PATH,
      operationId: "Pool_Create",
      inputSchema: z.object({ ...poolScope, ifMatch, ifNoneMatch, body: poolBody }).strict(),
      handler: (input) => {
        const schema = z.object({ ...poolScope, ifMatch, ifNoneMatch, body: poolBody }).strict();
        return run(schema, input, async (parsed): Promise<Pool> =>
          client.poolCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              poolName: parsed.poolName,
            },
            asBody<Pool>(parsed.body),
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "pool_disable_auto_scale",
      description: "Disables automatic scaling for a pool.",
      method: "POST",
      path: `${POOL_PATH}/disableAutoScale`,
      operationId: "Pool_DisableAutoScale",
      inputSchema: z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<Pool> =>
          client.poolDisableAutoScale(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              poolName: parsed.poolName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "pool_stop_resize",
      description:
        "Stops an ongoing resize operation on the pool; the pool stabilizes at its current node count.",
      method: "POST",
      path: `${POOL_PATH}/stopResize`,
      operationId: "Pool_StopResize",
      inputSchema: z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...poolScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<Pool> =>
          client.poolStopResize(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              poolName: parsed.poolName,
            },
            requestOptions(parsed)
          )
        );
      },
    },
    {
      name: "batch_account_regenerate_key",
      description: "Regenerates the specified account key for the Batch account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKeys`,
      operationId: "BatchAccount_RegenerateKey",
      inputSchema: z.object({ ...accountScope, ...regenerateKeyBody.shape }).strict(),
      handler: (input) => {
        const schema = z.object({ ...accountScope, ...regenerateKeyBody.shape }).strict();
        return run(schema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.batchAccountRegenerateKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { keyName: parsed.keyName } satisfies BatchAccountRegenerateKeyParameters,
            {}
          )
        );
      },
    },
    {
      name: "batch_account_synchronize_auto_storage_keys",
      description: "Synchronizes access keys for the auto-storage account configured for the Batch account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/syncAutoStorageKeys`,
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      inputSchema: z.object({ ...accountScope, ifMatch, ifNoneMatch }).strict(),
      handler: (input) => {
        const schema = z.object({ ...accountScope, ifMatch, ifNoneMatch }).strict();
        return run(schema, input, async (parsed): Promise<void> =>
          client.batchAccountSynchronizeAutoStorageKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            requestOptions(parsed)
          )
        );
      },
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
