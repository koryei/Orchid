import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountParams,
  type Application,
  type ApplicationCreateParameters,
  type ApplicationPackage,
  type ApplicationUpdateParameters,
  type BatchAccount,
  type BatchAccountCreateParameters,
  type BatchAccountKeys,
  type BatchAccountListResult,
  type BatchAccountUpdateParameters,
  type BatchLocationQuota,
  type Certificate,
  type CheckNameAvailabilityResult,
  type JsonObject,
  type JsonValue,
  type ListApplicationsResult,
  type ListCertificatesResult,
  type ListPoolsResult,
  type OperationListResult,
  type Pool,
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

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2017-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription ID (GUID-formatted string)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the Batch account");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the Batch account, unique within its region");

const locationNameSchema = z.string().min(1).describe("The Azure region, for example japaneast");

const applicationIdSchema = z.string().min(1).describe("The ID of the application");

const versionSchema = z.string().min(1).describe("The version of the application package");

const certificateNameSchema = z
  .string()
  .min(1)
  .describe("The certificate identifier: thumbprint algorithm and thumbprint separated by a dash");

const poolNameSchema = z.string().min(1).max(64).describe("The pool name, unique within the account");

const maxresultsSchema = z
  .number()
  .int()
  .optional()
  .describe("The maximum number of items to return in the response");

const selectSchema = z
  .string()
  .optional()
  .describe('Comma separated list of properties to return, e.g. "properties/provisioningState"');

const filterSchema = z
  .string()
  .optional()
  .describe("OData filter expression applied to the collection");

const ifMatchSchema = z
  .string()
  .optional()
  .describe('The entity state (ETag) version; "*" applies the operation unconditionally');

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe('Set to "*" to allow creation but prevent updating an existing entity');

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Arbitrary JSON object payload forwarded as the request body");

const subscriptionParams = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const resourceGroupParams = { ...subscriptionParams, resourceGroupName: resourceGroupNameSchema };
const accountParams = { ...resourceGroupParams, accountName: accountNameSchema };
const locationParams = { ...subscriptionParams, locationName: locationNameSchema };
const applicationParams = { ...accountParams, applicationId: applicationIdSchema };
const packageParams = { ...applicationParams, version: versionSchema };
const certificateParams = { ...accountParams, certificateName: certificateNameSchema };
const poolParams = { ...accountParams, poolName: poolNameSchema };
const listParams = { maxresults: maxresultsSchema, select: selectSchema, filter: filterSchema };

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const accountsListSchema = z.object(subscriptionParams).strict();
const checkNameAvailabilitySchema = z
  .object({
    ...locationParams,
    name: z.string().min(1).describe("The name to check for availability"),
  })
  .strict();
const quotasSchema = z.object(locationParams).strict();
const resourceGroupAccountsSchema = z.object(resourceGroupParams).strict();
const accountGetSchema = z.object(accountParams).strict();
const accountUpdateSchema = z.object({ ...accountParams, body: jsonObjectSchema }).strict();
const accountCreateSchema = z
  .object({
    ...accountParams,
    location: z.string().min(1).describe("The region in which to create the account"),
    body: jsonObjectSchema,
  })
  .strict();
const applicationListSchema = z.object({ ...accountParams, ...listParams }).strict();
const applicationSchema = z.object(applicationParams).strict();
const applicationUpdateSchema = z.object({ ...applicationParams, body: jsonObjectSchema }).strict();
const applicationCreateSchema = z.object({ ...applicationParams, body: jsonObjectSchema }).strict();
const packageSchema = z.object(packageParams).strict();
const activateSchema = z
  .object({
    ...packageParams,
    format: z.string().min(1).describe("The format of the application package binary file"),
  })
  .strict();
const certificateListSchema = z.object({ ...accountParams, ...listParams }).strict();
const certificateSchema = z.object(certificateParams).strict();
const certificateWriteSchema = z
  .object({
    ...certificateParams,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: jsonObjectSchema,
  })
  .strict();
const keysSchema = z.object(accountParams).strict();
const poolListSchema = z.object({ ...accountParams, ...listParams }).strict();
const poolSchema = z.object(poolParams).strict();
const poolWriteSchema = z
  .object({ ...poolParams, ifMatch: ifMatchSchema, ifNoneMatch: ifNoneMatchSchema, body: jsonObjectSchema })
  .strict();
const regenerateKeySchema = z
  .object({
    ...accountParams,
    keyName: z.enum(["Primary", "Secondary"]).describe("The type of account key to regenerate"),
  })
  .strict();

interface ScopeFields {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
  readonly apiVersion?: string;
}

interface ListFields extends ScopeFields {
  readonly maxresults?: number;
  readonly select?: string;
  readonly filter?: string;
}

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

function toAccountParams(parsed: ScopeFields): AccountParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
    apiVersion: parsed.apiVersion,
  };
}

function toApplicationParams(parsed: ScopeFields & { readonly applicationId: string }) {
  return { ...toAccountParams(parsed), applicationId: parsed.applicationId };
}

function toPackageParams(parsed: ScopeFields & { readonly applicationId: string; readonly version: string }) {
  return { ...toApplicationParams(parsed), version: parsed.version };
}

function toCertificateParams(parsed: ScopeFields & { readonly certificateName: string }) {
  return { ...toAccountParams(parsed), certificateName: parsed.certificateName };
}

function toPoolParams(parsed: ScopeFields & { readonly poolName: string }) {
  return { ...toAccountParams(parsed), poolName: parsed.poolName };
}

function toListOptions(parsed: ListFields): { maxresults?: number; select?: string; filter?: string } {
  return { maxresults: parsed.maxresults, select: parsed.select, filter: parsed.filter };
}

function asStringRecord(value: unknown): Record<string, string> | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") {
      out[key] = entry;
    }
  }
  return out;
}

function asJsonObject(value: unknown): JsonObject | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as JsonObject;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function toAccountBody(body: Record<string, unknown>) {
  return { tags: asStringRecord(body.tags), properties: asJsonObject(body.properties) };
}

function toApplicationBody(body: Record<string, unknown>, update: boolean) {
  if (update) {
    const parsed: ApplicationUpdateParameters = {
      allowUpdates: asBoolean(body.allowUpdates),
      defaultVersion: asString(body.defaultVersion),
      displayName: asString(body.displayName),
    };
    return parsed;
  }
  const created: ApplicationCreateParameters = {
    allowUpdates: asBoolean(body.allowUpdates),
    displayName: asString(body.displayName),
  };
  return created;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists available operations for the Microsoft.Batch provider (GET /providers/Microsoft.Batch/operations).",
      method: "GET",
      path: "/providers/Microsoft.Batch/operations",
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
        "Gets information about the Batch accounts associated with the subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_List",
      inputSchema: accountsListSchema,
      handler: (input) =>
        run(accountsListSchema, input, async (parsed): Promise<BatchAccountListResult> =>
          client.batchAccountList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "location_check_name_availability",
      description:
        "Checks whether the Batch account name is available in the specified region (POST .../locations/{locationName}/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability",
      operationId: "Location_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResult> =>
          client.locationCheckNameAvailability(
            {
              subscriptionId: parsed.subscriptionId,
              locationName: parsed.locationName,
              apiVersion: parsed.apiVersion,
            },
            { name: parsed.name, type: "Microsoft.Batch/batchAccounts" }
          )
        ),
    },
    {
      name: "location_get_quotas",
      description:
        "Gets the Batch service quotas for the subscription at the given location (GET .../locations/{locationName}/quotas).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
      operationId: "Location_GetQuotas",
      inputSchema: quotasSchema,
      handler: (input) =>
        run(quotasSchema, input, async (parsed): Promise<BatchLocationQuota> =>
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
        "Gets information about the Batch accounts associated with the specified resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_ListByResourceGroup",
      inputSchema: resourceGroupAccountsSchema,
      handler: (input) =>
        run(resourceGroupAccountsSchema, input, async (parsed): Promise<BatchAccountListResult> =>
          client.batchAccountListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "batch_account_delete",
      description: "Deletes the specified Batch account (DELETE .../batchAccounts/{accountName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Delete",
      inputSchema: accountGetSchema,
      handler: (input) =>
        run(accountGetSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.batchAccountDelete(toAccountParams(parsed))
        ),
    },
    {
      name: "batch_account_get",
      description: "Gets information about the specified Batch account (GET .../batchAccounts/{accountName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Get",
      inputSchema: accountGetSchema,
      handler: (input) =>
        run(accountGetSchema, input, async (parsed): Promise<BatchAccount> =>
          client.batchAccountGet(toAccountParams(parsed))
        ),
    },
    {
      name: "batch_account_update",
      description: "Updates the properties of an existing Batch account (PATCH .../batchAccounts/{accountName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Update",
      inputSchema: accountUpdateSchema,
      handler: (input) =>
        run(accountUpdateSchema, input, async (parsed): Promise<BatchAccount> => {
          const body: BatchAccountUpdateParameters = toAccountBody(parsed.body);
          return client.batchAccountUpdate(toAccountParams(parsed), body);
        }),
    },
    {
      name: "batch_account_create",
      description:
        "Creates a new Batch account with the specified parameters (PUT .../batchAccounts/{accountName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
      operationId: "BatchAccount_Create",
      inputSchema: accountCreateSchema,
      handler: (input) =>
        run(accountCreateSchema, input, async (parsed): Promise<BatchAccount> => {
          const body: BatchAccountCreateParameters = {
            location: parsed.location,
            ...toAccountBody(parsed.body),
          };
          return client.batchAccountCreate(toAccountParams(parsed), body);
        }),
    },
    {
      name: "application_list",
      description:
        "Lists all of the applications in the specified account (GET .../batchAccounts/{accountName}/applications).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications",
      operationId: "Application_List",
      inputSchema: applicationListSchema,
      handler: (input) =>
        run(applicationListSchema, input, async (parsed): Promise<ListApplicationsResult> =>
          client.applicationList({ ...toAccountParams(parsed), ...toListOptions(parsed) })
        ),
    },
    {
      name: "application_delete",
      description: "Deletes an application (DELETE .../applications/{applicationId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Delete",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.applicationDelete(toApplicationParams(parsed))
        ),
    },
    {
      name: "application_get",
      description: "Gets information about the specified application (GET .../applications/{applicationId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Get",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<Application> =>
          client.applicationGet(toApplicationParams(parsed))
        ),
    },
    {
      name: "application_update",
      description: "Updates settings for the specified application (PATCH .../applications/{applicationId}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Update",
      inputSchema: applicationUpdateSchema,
      handler: (input) =>
        run(applicationUpdateSchema, input, async (parsed): Promise<JsonValue | undefined> => {
          const body: ApplicationUpdateParameters = toApplicationBody(parsed.body, true);
          return client.applicationUpdate(toApplicationParams(parsed), body);
        }),
    },
    {
      name: "application_create",
      description: "Adds an application to the specified Batch account (PUT .../applications/{applicationId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
      operationId: "Application_Create",
      inputSchema: applicationCreateSchema,
      handler: (input) =>
        run(applicationCreateSchema, input, async (parsed): Promise<Application> => {
          const body: ApplicationCreateParameters = toApplicationBody(parsed.body, false);
          return client.applicationCreate(toApplicationParams(parsed), body);
        }),
    },
    {
      name: "application_package_delete",
      description:
        "Deletes an application package record and its associated binary file (DELETE .../applications/{applicationId}/versions/{version}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
      operationId: "ApplicationPackage_Delete",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.applicationPackageDelete(toPackageParams(parsed))
        ),
    },
    {
      name: "application_package_get",
      description:
        "Gets information about the specified application package (GET .../applications/{applicationId}/versions/{version}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
      operationId: "ApplicationPackage_Get",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageGet(toPackageParams(parsed))
        ),
    },
    {
      name: "application_package_create",
      description:
        "Creates an application package record (PUT .../applications/{applicationId}/versions/{version}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
      operationId: "ApplicationPackage_Create",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<ApplicationPackage> =>
          client.applicationPackageCreate(toPackageParams(parsed))
        ),
    },
    {
      name: "application_package_activate",
      description:
        "Activates the specified application package (POST .../applications/{applicationId}/versions/{version}/activate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate",
      operationId: "ApplicationPackage_Activate",
      inputSchema: activateSchema,
      handler: (input) =>
        run(activateSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.applicationPackageActivate(toPackageParams(parsed), { format: parsed.format })
        ),
    },
    {
      name: "certificate_list_by_batch_account",
      description:
        "Lists all of the certificates in the specified account (GET .../batchAccounts/{accountName}/certificates).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates",
      operationId: "Certificate_ListByBatchAccount",
      inputSchema: certificateListSchema,
      handler: (input) =>
        run(certificateListSchema, input, async (parsed): Promise<ListCertificatesResult> =>
          client.certificateListByBatchAccount({ ...toAccountParams(parsed), ...toListOptions(parsed) })
        ),
    },
    {
      name: "certificate_delete",
      description: "Deletes the specified certificate (DELETE .../certificates/{certificateName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
      operationId: "Certificate_Delete",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.certificateDelete(toCertificateParams(parsed))
        ),
    },
    {
      name: "certificate_get",
      description: "Gets information about the specified certificate (GET .../certificates/{certificateName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
      operationId: "Certificate_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<Certificate> =>
          client.certificateGet(toCertificateParams(parsed))
        ),
    },
    {
      name: "certificate_update",
      description: "Updates the properties of an existing certificate (PATCH .../certificates/{certificateName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
      operationId: "Certificate_Update",
      inputSchema: certificateWriteSchema,
      handler: (input) =>
        run(certificateWriteSchema, input, async (parsed): Promise<Certificate> =>
          client.certificateUpdate(
            { ...toCertificateParams(parsed), ifMatch: parsed.ifMatch },
            { properties: parsed.body }
          )
        ),
    },
    {
      name: "certificate_create",
      description: "Creates a new certificate inside the specified account (PUT .../certificates/{certificateName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
      operationId: "Certificate_Create",
      inputSchema: certificateWriteSchema,
      handler: (input) =>
        run(certificateWriteSchema, input, async (parsed): Promise<Certificate> =>
          client.certificateCreate(
            { ...toCertificateParams(parsed), ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch },
            { properties: parsed.body }
          )
        ),
    },
    {
      name: "certificate_cancel_deletion",
      description:
        "Cancels a failed deletion of a certificate from the specified account (POST .../certificates/{certificateName}/cancelDelete).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}/cancelDelete",
      operationId: "Certificate_CancelDeletion",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<Certificate> =>
          client.certificateCancelDeletion(toCertificateParams(parsed))
        ),
    },
    {
      name: "batch_account_get_keys",
      description:
        "Gets the account keys for the specified Batch account (POST .../batchAccounts/{accountName}/listKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys",
      operationId: "BatchAccount_GetKeys",
      inputSchema: keysSchema,
      handler: (input) =>
        run(keysSchema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.batchAccountGetKeys(toAccountParams(parsed))
        ),
    },
    {
      name: "pool_list_by_batch_account",
      description: "Lists all of the pools in the specified account (GET .../batchAccounts/{accountName}/pools).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools",
      operationId: "Pool_ListByBatchAccount",
      inputSchema: poolListSchema,
      handler: (input) =>
        run(poolListSchema, input, async (parsed): Promise<ListPoolsResult> =>
          client.poolListByBatchAccount({ ...toAccountParams(parsed), ...toListOptions(parsed) })
        ),
    },
    {
      name: "pool_delete",
      description: "Deletes the specified pool (DELETE .../pools/{poolName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
      operationId: "Pool_Delete",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.poolDelete(toPoolParams(parsed))
        ),
    },
    {
      name: "pool_get",
      description: "Gets information about the specified pool (GET .../pools/{poolName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
      operationId: "Pool_Get",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<Pool> => client.poolGet(toPoolParams(parsed))),
    },
    {
      name: "pool_update",
      description: "Updates the properties of an existing pool (PATCH .../pools/{poolName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
      operationId: "Pool_Update",
      inputSchema: poolWriteSchema,
      handler: (input) =>
        run(poolWriteSchema, input, async (parsed): Promise<Pool> =>
          client.poolUpdate({ ...toPoolParams(parsed), ifMatch: parsed.ifMatch }, { properties: parsed.body })
        ),
    },
    {
      name: "pool_create",
      description: "Creates a new pool inside the specified account (PUT .../pools/{poolName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
      operationId: "Pool_Create",
      inputSchema: poolWriteSchema,
      handler: (input) =>
        run(poolWriteSchema, input, async (parsed): Promise<Pool> =>
          client.poolCreate(
            { ...toPoolParams(parsed), ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch },
            { properties: parsed.body }
          )
        ),
    },
    {
      name: "pool_disable_auto_scale",
      description: "Disables automatic scaling for a pool (POST .../pools/{poolName}/disableAutoScale).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/disableAutoScale",
      operationId: "Pool_DisableAutoScale",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<Pool> =>
          client.poolDisableAutoScale(toPoolParams(parsed))
        ),
    },
    {
      name: "pool_stop_resize",
      description: "Stops an ongoing resize operation on the pool (POST .../pools/{poolName}/stopResize).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/stopResize",
      operationId: "Pool_StopResize",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<Pool> => client.poolStopResize(toPoolParams(parsed))),
    },
    {
      name: "batch_account_regenerate_key",
      description:
        "Regenerates the specified account key for the Batch account (POST .../batchAccounts/{accountName}/regenerateKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/regenerateKeys",
      operationId: "BatchAccount_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<BatchAccountKeys> =>
          client.batchAccountRegenerateKey(toAccountParams(parsed), { keyName: parsed.keyName })
        ),
    },
    {
      name: "batch_account_synchronize_auto_storage_keys",
      description:
        "Synchronizes access keys for the auto-storage account configured for the specified Batch account (POST .../batchAccounts/{accountName}/syncAutoStorageKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/syncAutoStorageKeys",
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      inputSchema: keysSchema,
      handler: (input) =>
        run(keysSchema, input, async (parsed): Promise<JsonValue | undefined> =>
          client.batchAccountSynchronizeAutoStorageKeys(toAccountParams(parsed))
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
