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
  type Certificate,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ListApplicationPackagesResult,
  type ListApplicationsResult,
  type ListCertificatesResult,
  type ListPoolsResult,
  type OperationListResult,
  type Pool,
} from "./client";
import { assertSafeJsonValue, redactSecrets } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCT = `${RG}/providers/Microsoft.Batch/batchAccounts/{accountName}`;
const APP = `${ACCT}/applications/{applicationName}`;
const PKG = `${APP}/versions/{versionName}`;
const CERT = `${ACCT}/certificates/{certificateName}`;
const POOL = `${ACCT}/pools/{poolName}`;

/** Any C0/C1 control character, including CR, LF and NUL. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Traversal primitives, raw or percent-encoded. */
const TRAVERSAL = /(?:^|[\\/])\.{1,2}(?:[\\/]|$)|%2e|%2f|%5c|%00/i;
/** A URI scheme followed by `:`, which the URL parser would treat as absolute. */
const URI_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Validate the raw value before any Zod parsing.
 *
 * Zod rebuilds objects while parsing, which silently drops a `__proto__` own
 * key, so pollution has to be caught on the untouched input.
 */
function guardJson(value: unknown): unknown {
  assertSafeJsonValue(value, "mcp input");
  return value;
}

/** A JSON object bounded in depth, size, and key names. */
const jsonObjectSchema = z.preprocess(guardJson, z.record(z.string(), z.unknown()));

/** A path-parameter string: bounded, no control characters, no traversal. */
function segmentString(min: number, max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: "must not contain control characters",
    })
    .refine((value) => !TRAVERSAL.test(value) && !value.includes("\\") && !URI_SCHEME.test(value), {
      message: "must not contain path traversal sequences",
    })
    .describe(description);
}

/** A free-text query string: bounded and free of control characters. */
function textString(max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: "must not contain control characters",
    })
    .describe(description);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = segmentString(
  1,
  256,
  "The Azure subscription ID, a GUID-formatted string"
);

const resourceGroupNameSchema = segmentString(
  1,
  256,
  "The name of the resource group that contains the Batch account"
);

const accountNameSchema = segmentString(3, 24, "The name of the Batch account, unique within its region");

const applicationNameSchema = segmentString(
  1,
  64,
  "The name of the application, unique within the account"
);

const versionNameSchema = segmentString(1, 64, "The version of the application");

const certificateNameSchema = segmentString(
  5,
  45,
  "The certificate identifier: algorithm and thumbprint separated by a dash, e.g. sha1-a3d1c5"
);

const poolNameSchema = segmentString(1, 64, "The pool name, unique within the account");

const locationNameSchema = segmentString(1, 128, "The Azure region, e.g. japaneast");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(1_000)
  .optional()
  .describe("The maximum number of items to return in the response");

const ifMatchSchema = z
  .string()
  .max(256)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .optional()
  .describe('The entity state (ETag) version. "*" applies the operation unconditionally');

const ifNoneMatchSchema = z
  .string()
  .max(256)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .optional()
  .describe("Set to '*' to allow creation but prevent updating an existing resource");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const accountScopeSchema = z.object(scopeShape).strict();

const accountEntityShape = {
  ...scopeShape,
  ifMatch: ifMatchSchema,
  ifNoneMatch: ifNoneMatchSchema,
};

const applicationScopeSchema = z.object({ ...scopeShape, applicationName: applicationNameSchema }).strict();

const packageScopeSchema = z
  .object({ ...scopeShape, applicationName: applicationNameSchema, versionName: versionNameSchema })
  .strict();

const certificateScopeSchema = z
  .object({ ...scopeShape, certificateName: certificateNameSchema })
  .strict();

const poolScopeSchema = z.object({ ...scopeShape, poolName: poolNameSchema }).strict();

const listScopeSchema = z
  .object({
    ...scopeShape,
    maxresults: maxResultsSchema,
    select: textString(2_048, "Comma separated list of top-level properties under properties/").optional(),
    filter: textString(2_048, "OData filter expression").optional(),
  })
  .strict();

const applicationListSchema = z
  .object({ ...scopeShape, maxresults: maxResultsSchema })
  .strict();

const packageListSchema = z
  .object({ ...scopeShape, applicationName: applicationNameSchema, maxresults: maxResultsSchema })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const locationScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, locationName: locationNameSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        name: z.string().min(1).max(256).describe("The name to check for availability"),
        type: z
          .literal("Microsoft.Batch/batchAccounts")
          .describe("The resource type, must be Microsoft.Batch/batchAccounts"),
      })
      .strict(),
  })
  .strict();

const accountCreateSchema = z
  .object({
    ...scopeShape,
    body: z
      .object({
        location: z.string().min(1).max(128).describe("The region in which to create the account"),
        properties: jsonObjectSchema.optional(),
        tags: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
  })
  .strict();

const accountUpdateSchema = z
  .object({
    ...scopeShape,
    body: z
      .object({
        properties: jsonObjectSchema.optional(),
        tags: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
  })
  .strict();

const accountRegenerateKeySchema = z
  .object({
    ...scopeShape,
    body: z.object({ keyName: z.enum(["Primary", "Secondary"]) }).strict(),
  })
  .strict();

const applicationBodySchema = z
  .object({
    etag: z.string().max(256).optional(),
    properties: z
      .object({
        allowUpdates: z.boolean().optional(),
        defaultVersion: z.string().max(64).optional(),
        displayName: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const applicationCreateSchema = z
  .object({ ...scopeShape, applicationName: applicationNameSchema, body: applicationBodySchema.optional() })
  .strict();

const applicationUpdateSchema = z
  .object({ ...scopeShape, applicationName: applicationNameSchema, body: applicationBodySchema })
  .strict();

const packageBodySchema = z
  .object({
    etag: z.string().max(256).optional(),
    properties: jsonObjectSchema.optional(),
  })
  .strict();

const packageCreateSchema = z
  .object({
    ...scopeShape,
    applicationName: applicationNameSchema,
    versionName: versionNameSchema,
    body: packageBodySchema.optional(),
  })
  .strict();

const activatePackageSchema = z
  .object({
    ...scopeShape,
    applicationName: applicationNameSchema,
    versionName: versionNameSchema,
    body: z
      .object({ format: z.string().min(1).max(64).describe("The format of the application package binary file") })
      .strict(),
  })
  .strict();

const certificateBodySchema = z
  .object({
    etag: z.string().max(256).optional(),
    properties: z
      .object({
        data: z.string().min(1).max(1_000_000).describe("The base64-encoded contents of the certificate"),
        password: z.string().max(1_024).optional(),
        format: z.enum(["Pfx", "Cer"]).optional(),
        thumbprint: z.string().max(256).optional(),
        thumbprintAlgorithm: z.string().max(64).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateEntitySchema = z
  .object({ ...accountEntityShape, certificateName: certificateNameSchema, body: certificateBodySchema })
  .strict();

const poolBodySchema = z
  .object({
    etag: z.string().max(256).optional(),
    properties: jsonObjectSchema.optional(),
  })
  .strict();

const poolEntitySchema = z
  .object({ ...accountEntityShape, poolName: poolNameSchema, body: poolBodySchema })
  .strict();

/** Declarative description of one MCP tool bound to an SDK call. */
interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = redactSecrets(data);
  } else {
    text = redactSecrets(JSON.stringify(data));
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text: redactSecrets(text) }], isError: true };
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

function tool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, spec.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "operations_list",
      description: "Lists available operations for the Microsoft.Batch provider.",
      method: "GET",
      path: "/providers/Microsoft.Batch/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      execute: async (parsed): Promise<OperationListResult> =>
        client.operationsList({ apiVersion: parsed.apiVersion }),
    }),
    tool({
      name: "batch_account_list",
      description: "Gets information about the Batch accounts associated with the subscription.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Batch/batchAccounts`,
      operationId: "BatchAccount_List",
      inputSchema: subscriptionScopeSchema,
      execute: async (parsed): Promise<BatchAccountListResult> =>
        client.batchAccountList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }),
    }),
    tool({
      name: "location_check_name_availability",
      description: "Checks whether the Batch account name is available in the specified region.",
      method: "POST",
      path: `${SUB}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability`,
      operationId: "Location_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      execute: async (parsed): Promise<CheckNameAvailabilityResult> =>
        client.locationCheckNameAvailability({
          subscriptionId: parsed.subscriptionId,
          locationName: parsed.locationName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "location_get_quotas",
      description: "Gets the Batch service quotas for the subscription at the given location.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Batch/locations/{locationName}/quotas`,
      operationId: "Location_GetQuotas",
      inputSchema: locationScopeSchema,
      execute: async (parsed): Promise<BatchLocationQuota> =>
        client.locationGetQuotas({
          subscriptionId: parsed.subscriptionId,
          locationName: parsed.locationName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "batch_account_list_by_resource_group",
      description: "Gets information about the Batch accounts associated with the specified resource group.",
      method: "GET",
      path: `${RG}/providers/Microsoft.Batch/batchAccounts`,
      operationId: "BatchAccount_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      execute: async (parsed): Promise<BatchAccountListResult> =>
        client.batchAccountListByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "batch_account_delete",
      description: "Deletes the specified Batch account.",
      method: "DELETE",
      path: ACCT,
      operationId: "BatchAccount_Delete",
      inputSchema: accountScopeSchema,
      execute: async (parsed): Promise<void> =>
        client.batchAccountDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "batch_account_get",
      description: "Gets information about the specified Batch account.",
      method: "GET",
      path: ACCT,
      operationId: "BatchAccount_Get",
      inputSchema: accountScopeSchema,
      execute: async (parsed): Promise<BatchAccount> =>
        client.batchAccountGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "batch_account_update",
      description: "Updates the properties of an existing Batch account.",
      method: "PATCH",
      path: ACCT,
      operationId: "BatchAccount_Update",
      inputSchema: accountUpdateSchema,
      execute: async (parsed): Promise<BatchAccount> =>
        client.batchAccountUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "batch_account_create",
      description: "Creates a new Batch account with the specified parameters.",
      method: "PUT",
      path: ACCT,
      operationId: "BatchAccount_Create",
      inputSchema: accountCreateSchema,
      execute: async (parsed): Promise<BatchAccount> =>
        client.batchAccountCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "batch_account_get_keys",
      description: "Gets the account keys for the specified Batch account.",
      method: "POST",
      path: `${ACCT}/listKeys`,
      operationId: "BatchAccount_GetKeys",
      inputSchema: accountScopeSchema,
      execute: async (parsed): Promise<BatchAccountKeys> =>
        client.batchAccountGetKeys({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "batch_account_regenerate_key",
      description: "Regenerates the specified account key for the Batch account.",
      method: "POST",
      path: `${ACCT}/regenerateKeys`,
      operationId: "BatchAccount_RegenerateKey",
      inputSchema: accountRegenerateKeySchema,
      execute: async (parsed): Promise<BatchAccountKeys> =>
        client.batchAccountRegenerateKey({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "batch_account_synchronize_auto_storage_keys",
      description: "Synchronizes access keys for the auto-storage account configured for the Batch account.",
      method: "POST",
      path: `${ACCT}/syncAutoStorageKeys`,
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      inputSchema: accountScopeSchema,
      execute: async (parsed): Promise<void> =>
        client.batchAccountSynchronizeAutoStorageKeys({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_list",
      description: "Lists all of the applications in the specified account.",
      method: "GET",
      path: `${ACCT}/applications`,
      operationId: "Application_List",
      inputSchema: applicationListSchema,
      execute: async (parsed): Promise<ListApplicationsResult> =>
        client.applicationList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          maxresults: parsed.maxresults,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_delete",
      description: "Deletes an application.",
      method: "DELETE",
      path: APP,
      operationId: "Application_Delete",
      inputSchema: applicationScopeSchema,
      execute: async (parsed): Promise<void> =>
        client.applicationDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_get",
      description: "Gets information about the specified application.",
      method: "GET",
      path: APP,
      operationId: "Application_Get",
      inputSchema: applicationScopeSchema,
      execute: async (parsed): Promise<Application> =>
        client.applicationGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_update",
      description: "Updates settings for the specified application.",
      method: "PATCH",
      path: APP,
      operationId: "Application_Update",
      inputSchema: applicationUpdateSchema,
      execute: async (parsed): Promise<Application> =>
        client.applicationUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "application_create",
      description: "Adds an application to the specified Batch account.",
      method: "PUT",
      path: APP,
      operationId: "Application_Create",
      inputSchema: applicationCreateSchema,
      execute: async (parsed): Promise<Application> =>
        client.applicationCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "application_package_list",
      description: "Lists all of the application packages in the specified application.",
      method: "GET",
      path: `${APP}/versions`,
      operationId: "ApplicationPackage_List",
      inputSchema: packageListSchema,
      execute: async (parsed): Promise<ListApplicationPackagesResult> =>
        client.applicationPackageList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          maxresults: parsed.maxresults,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_package_delete",
      description: "Deletes an application package record and its associated binary file.",
      method: "DELETE",
      path: PKG,
      operationId: "ApplicationPackage_Delete",
      inputSchema: packageScopeSchema,
      execute: async (parsed): Promise<void> =>
        client.applicationPackageDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          versionName: parsed.versionName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_package_get",
      description: "Gets information about the specified application package.",
      method: "GET",
      path: PKG,
      operationId: "ApplicationPackage_Get",
      inputSchema: packageScopeSchema,
      execute: async (parsed): Promise<ApplicationPackage> =>
        client.applicationPackageGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          versionName: parsed.versionName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "application_package_create",
      description: "Creates an application package record holding the SAS URL for upload.",
      method: "PUT",
      path: PKG,
      operationId: "ApplicationPackage_Create",
      inputSchema: packageCreateSchema,
      execute: async (parsed): Promise<ApplicationPackage> =>
        client.applicationPackageCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          versionName: parsed.versionName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "application_package_activate",
      description: "Activates the specified application package after it was created and uploaded.",
      method: "POST",
      path: `${PKG}/activate`,
      operationId: "ApplicationPackage_Activate",
      inputSchema: activatePackageSchema,
      execute: async (parsed): Promise<ApplicationPackage> =>
        client.applicationPackageActivate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          applicationName: parsed.applicationName,
          versionName: parsed.versionName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "certificate_list_by_batch_account",
      description: "Lists all of the certificates in the specified account.",
      method: "GET",
      path: `${ACCT}/certificates`,
      operationId: "Certificate_ListByBatchAccount",
      inputSchema: listScopeSchema,
      execute: async (parsed): Promise<ListCertificatesResult> =>
        client.certificateListByBatchAccount({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          maxresults: parsed.maxresults,
          select: parsed.select,
          filter: parsed.filter,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "certificate_delete",
      description: "Deletes the specified certificate.",
      method: "DELETE",
      path: CERT,
      operationId: "Certificate_Delete",
      inputSchema: certificateScopeSchema,
      execute: async (parsed): Promise<void> =>
        client.certificateDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          certificateName: parsed.certificateName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "certificate_get",
      description: "Gets information about the specified certificate.",
      method: "GET",
      path: CERT,
      operationId: "Certificate_Get",
      inputSchema: certificateScopeSchema,
      execute: async (parsed): Promise<Certificate> =>
        client.certificateGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          certificateName: parsed.certificateName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "certificate_update",
      description: "Updates the properties of an existing certificate.",
      method: "PATCH",
      path: CERT,
      operationId: "Certificate_Update",
      inputSchema: certificateEntitySchema,
      execute: async (parsed): Promise<Certificate> =>
        client.certificateUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          certificateName: parsed.certificateName,
          ifMatch: parsed.ifMatch,
          ifNoneMatch: parsed.ifNoneMatch,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "certificate_create",
      description: "Creates a new certificate inside the specified account.",
      method: "PUT",
      path: CERT,
      operationId: "Certificate_Create",
      inputSchema: certificateEntitySchema,
      execute: async (parsed): Promise<Certificate> =>
        client.certificateCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          certificateName: parsed.certificateName,
          ifMatch: parsed.ifMatch,
          ifNoneMatch: parsed.ifNoneMatch,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "certificate_cancel_deletion",
      description: "Cancels a failed deletion of a certificate from the specified account.",
      method: "POST",
      path: `${CERT}/cancelDelete`,
      operationId: "Certificate_CancelDeletion",
      inputSchema: certificateScopeSchema,
      execute: async (parsed): Promise<Certificate> =>
        client.certificateCancelDeletion({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          certificateName: parsed.certificateName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "pool_list_by_batch_account",
      description: "Lists all of the pools in the specified account.",
      method: "GET",
      path: `${ACCT}/pools`,
      operationId: "Pool_ListByBatchAccount",
      inputSchema: listScopeSchema,
      execute: async (parsed): Promise<ListPoolsResult> =>
        client.poolListByBatchAccount({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          maxresults: parsed.maxresults,
          select: parsed.select,
          filter: parsed.filter,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "pool_delete",
      description: "Deletes the specified pool.",
      method: "DELETE",
      path: POOL,
      operationId: "Pool_Delete",
      inputSchema: poolScopeSchema,
      execute: async (parsed): Promise<void> =>
        client.poolDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          poolName: parsed.poolName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "pool_get",
      description: "Gets information about the specified pool.",
      method: "GET",
      path: POOL,
      operationId: "Pool_Get",
      inputSchema: poolScopeSchema,
      execute: async (parsed): Promise<Pool> =>
        client.poolGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          poolName: parsed.poolName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "pool_update",
      description: "Updates the properties of an existing pool.",
      method: "PATCH",
      path: POOL,
      operationId: "Pool_Update",
      inputSchema: poolEntitySchema,
      execute: async (parsed): Promise<Pool> =>
        client.poolUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          poolName: parsed.poolName,
          ifMatch: parsed.ifMatch,
          ifNoneMatch: parsed.ifNoneMatch,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "pool_create",
      description: "Creates a new pool inside the specified account.",
      method: "PUT",
      path: POOL,
      operationId: "Pool_Create",
      inputSchema: poolEntitySchema,
      execute: async (parsed): Promise<Pool> =>
        client.poolCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          poolName: parsed.poolName,
          ifMatch: parsed.ifMatch,
          ifNoneMatch: parsed.ifNoneMatch,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    tool({
      name: "pool_disable_auto_scale",
      description: "Disables automatic scaling for a pool.",
      method: "POST",
      path: `${POOL}/disableAutoScale`,
      operationId: "Pool_DisableAutoScale",
      inputSchema: poolScopeSchema,
      execute: async (parsed): Promise<Pool> =>
        client.poolDisableAutoScale({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          poolName: parsed.poolName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    tool({
      name: "pool_stop_resize",
      description: "Stops an ongoing resize operation on the pool.",
      method: "POST",
      path: `${POOL}/stopResize`,
      operationId: "Pool_StopResize",
      inputSchema: poolScopeSchema,
      execute: async (parsed): Promise<Pool> =>
        client.poolStopResize({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
          poolName: parsed.poolName,
          apiVersion: parsed.apiVersion,
        }),
    }),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
