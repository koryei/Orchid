import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type SendRequest } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger";
const SERVER_VERSION = "2018-12-01";

const SUBSCRIPTION_ID = z.string().min(1).describe("The Azure subscription ID (GUID).");
const RESOURCE_GROUP = z.string().min(1).describe("The resource group containing the Batch account.");
const ACCOUNT_NAME = z.string().min(3).max(24).describe("The name of the Batch account.");
const APPLICATION_NAME = z.string().min(1).max(64).describe("The name of the application.");
const VERSION_NAME = z.string().min(1).max(64).describe("The version of the application package.");
const CERTIFICATE_NAME = z.string().min(5).max(45).describe("Certificate identifier, algorithm and thumbprint separated by a dash.");
const POOL_NAME = z.string().min(1).max(64).describe("The pool name, unique within the Batch account.");
const API_VERSION = z.string().min(1).optional().describe("The API version to use (defaults to 2018-12-01).");
const LOCATION_NAME = z.string().min(1).describe("The Azure region, for example japaneast.");

const subscriptionFields = { subscriptionId: SUBSCRIPTION_ID.optional() };
const apiVersionFields = { apiVersion: API_VERSION };
const resourceGroupFields = { ...subscriptionFields, resourceGroupName: RESOURCE_GROUP };
const accountFields = { ...resourceGroupFields, accountName: ACCOUNT_NAME };
const applicationFields = { ...accountFields, applicationName: APPLICATION_NAME };
const packageFields = { ...applicationFields, versionName: VERSION_NAME };
const certificateFields = { ...accountFields, certificateName: CERTIFICATE_NAME };
const poolFields = { ...accountFields, poolName: POOL_NAME };

const tags = z.record(z.string()).describe("User-specified tags.");

const batchAccountCreateBody = z
  .object({
    location: z.string().min(1).describe("The region in which to create the account."),
    tags: tags.optional(),
    properties: z
      .object({
        autoStorage: z.object({ storageAccountId: z.string().min(1) }).strict().optional(),
        poolAllocationMode: z.enum(["BatchService", "UserSubscription"]).optional(),
        keyVaultReference: z.object({ id: z.string().min(1), url: z.string().min(1) }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const batchAccountUpdateBody = z
  .object({
    tags: tags.optional(),
    properties: z
      .object({ autoStorage: z.object({ storageAccountId: z.string().min(1) }).strict().optional() })
      .strict()
      .optional(),
  })
  .strict();

const certificatePropertiesBody = z
  .object({
    data: z.string().min(1).describe("The base64-encoded contents of the certificate."),
    password: z.string().optional().describe("Password for a Pfx certificate; omitted for Cer."),
    format: z.enum(["Pfx", "Cer"]).optional(),
    thumbprint: z.string().optional(),
    thumbprintAlgorithm: z.string().optional(),
  })
  .strict();

const ifMatch = z.string().optional().describe("ETag for optimistic concurrency; '*' applies unconditionally.");
const ifNoneMatch = z.string().optional().describe("Set to '*' to only create when the resource is absent.");

/** Build a path-parameter record from a validated input. */
function pickPath(input: unknown, keys: readonly string[]): Record<string, string> {
  if (typeof input !== "object" || input === null) {
    return {};
  }
  const record = input as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

/** Build the api-version query entry from a validated input. */
function versionQuery(apiVersion: string | undefined): Record<string, string> {
  return apiVersion === undefined ? {} : { "api-version": apiVersion };
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const detail = error instanceof ApiError && error.body !== undefined ? ` ${JSON.stringify(error.body)}` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}${detail}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, spec.execute),
  };
}

const ACCOUNT_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}";
const APPLICATION_PATH = `${ACCOUNT_PATH}/applications/{applicationName}`;
const PACKAGE_PATH = `${APPLICATION_PATH}/versions/{versionName}`;
const CERTIFICATE_PATH = `${ACCOUNT_PATH}/certificates/{certificateName}`;
const POOL_PATH = `${ACCOUNT_PATH}/pools/{poolName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const call = (request: SendRequest): Promise<unknown> => client.send(request);

  return [
    makeTool({
      name: "operations_list",
      description: "Lists available operations for the Microsoft.Batch provider.",
      method: "GET",
      path: "/providers/Microsoft.Batch/operations",
      operationId: "Operations_List",
      schema: z.object({ ...apiVersionFields }).strict(),
      execute: (parsed) => call({ method: "GET", path: "/providers/Microsoft.Batch/operations", query: versionQuery(parsed.apiVersion) }),
    }),
    makeTool({
      name: "batch_account_list",
      description: "Gets information about the Batch accounts associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_List",
      schema: z.object({ ...subscriptionFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
          pathParams: pickPath(parsed, ["subscriptionId"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "location_check_name_availability",
      description: "Checks whether the Batch account name is available in the specified region.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability",
      operationId: "Location_CheckNameAvailability",
      schema: z
        .object({
          ...subscriptionFields,
          ...apiVersionFields,
          locationName: LOCATION_NAME,
          body: z.object({ name: z.string().min(1), type: z.literal("Microsoft.Batch/batchAccounts") }).strict(),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability",
          pathParams: pickPath(parsed, ["subscriptionId", "locationName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "location_get_quotas",
      description: "Gets the Batch service quotas for the subscription at the given location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
      operationId: "Location_GetQuotas",
      schema: z.object({ ...subscriptionFields, ...apiVersionFields, locationName: LOCATION_NAME }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
          pathParams: pickPath(parsed, ["subscriptionId", "locationName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "batch_account_list_by_resource_group",
      description: "Gets information about the Batch accounts associated with the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
      operationId: "BatchAccount_ListByResourceGroup",
      schema: z.object({ ...resourceGroupFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "batch_account_delete",
      description: "Deletes the specified Batch account.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Delete",
      schema: z.object({ ...accountFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "DELETE",
          path: ACCOUNT_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "batch_account_get",
      description: "Gets information about the specified Batch account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Get",
      schema: z.object({ ...accountFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: ACCOUNT_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "batch_account_update",
      description: "Updates the properties of an existing Batch account.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Update",
      schema: z.object({ ...accountFields, ...apiVersionFields, body: batchAccountUpdateBody }).strict(),
      execute: (parsed) =>
        call({
          method: "PATCH",
          path: ACCOUNT_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "batch_account_create",
      description: "Creates a new Batch account with the specified parameters.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "BatchAccount_Create",
      schema: z.object({ ...accountFields, ...apiVersionFields, body: batchAccountCreateBody }).strict(),
      execute: (parsed) =>
        call({
          method: "PUT",
          path: ACCOUNT_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "application_list",
      description: "Lists all of the applications in the specified account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/applications`,
      operationId: "Application_List",
      schema: z.object({ ...accountFields, ...apiVersionFields, maxresults: z.number().int().positive().optional() }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: `${ACCOUNT_PATH}/applications`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: { ...versionQuery(parsed.apiVersion), maxresults: parsed.maxresults },
        }),
    }),
    makeTool({
      name: "application_delete",
      description: "Deletes an application.",
      method: "DELETE",
      path: APPLICATION_PATH,
      operationId: "Application_Delete",
      schema: z.object({ ...applicationFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "DELETE",
          path: APPLICATION_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "application_get",
      description: "Gets information about the specified application.",
      method: "GET",
      path: APPLICATION_PATH,
      operationId: "Application_Get",
      schema: z.object({ ...applicationFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: APPLICATION_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "application_update",
      description: "Updates settings for the specified application.",
      method: "PATCH",
      path: APPLICATION_PATH,
      operationId: "Application_Update",
      schema: z
        .object({
          ...applicationFields,
          ...apiVersionFields,
          body: z
            .object({
              properties: z
                .object({
                  displayName: z.string().optional(),
                  allowUpdates: z.boolean().optional(),
                  defaultVersion: z.string().optional(),
                })
                .strict()
                .optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "PATCH",
          path: APPLICATION_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "application_create",
      description: "Adds an application to the specified Batch account.",
      method: "PUT",
      path: APPLICATION_PATH,
      operationId: "Application_Create",
      schema: z
        .object({
          ...applicationFields,
          ...apiVersionFields,
          body: z
            .object({
              properties: z
                .object({
                  displayName: z.string().optional(),
                  allowUpdates: z.boolean().optional(),
                  defaultVersion: z.string().optional(),
                })
                .strict()
                .optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "PUT",
          path: APPLICATION_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "application_package_list",
      description: "Lists all of the application packages in the specified application.",
      method: "GET",
      path: `${APPLICATION_PATH}/versions`,
      operationId: "ApplicationPackage_List",
      schema: z.object({ ...applicationFields, ...apiVersionFields, maxresults: z.number().int().positive().optional() }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: `${APPLICATION_PATH}/versions`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName"]),
          query: { ...versionQuery(parsed.apiVersion), maxresults: parsed.maxresults },
        }),
    }),
    makeTool({
      name: "application_package_delete",
      description: "Deletes an application package record and its associated binary file.",
      method: "DELETE",
      path: PACKAGE_PATH,
      operationId: "ApplicationPackage_Delete",
      schema: z.object({ ...packageFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "DELETE",
          path: PACKAGE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName", "versionName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "application_package_get",
      description: "Gets information about the specified application package.",
      method: "GET",
      path: PACKAGE_PATH,
      operationId: "ApplicationPackage_Get",
      schema: z.object({ ...packageFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: PACKAGE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName", "versionName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "application_package_create",
      description: "Creates an application package record.",
      method: "PUT",
      path: PACKAGE_PATH,
      operationId: "ApplicationPackage_Create",
      schema: z
        .object({
          ...packageFields,
          ...apiVersionFields,
          body: z.object({ properties: z.record(z.unknown()).optional() }).strict().optional(),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "PUT",
          path: PACKAGE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName", "versionName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "application_package_activate",
      description: "Activates the specified application package.",
      method: "POST",
      path: `${PACKAGE_PATH}/activate`,
      operationId: "ApplicationPackage_Activate",
      schema: z.object({ ...packageFields, ...apiVersionFields, body: z.object({ format: z.string().min(1) }).strict() }).strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${PACKAGE_PATH}/activate`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "applicationName", "versionName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "certificate_list_by_batch_account",
      description: "Lists all of the certificates in the specified account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/certificates`,
      operationId: "Certificate_ListByBatchAccount",
      schema: z
        .object({
          ...accountFields,
          ...apiVersionFields,
          maxresults: z.number().int().positive().optional(),
          select: z.string().optional().describe("Comma separated list of properties to return."),
          filter: z.string().optional().describe("OData filter expression."),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: `${ACCOUNT_PATH}/certificates`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: { ...versionQuery(parsed.apiVersion), maxresults: parsed.maxresults, $select: parsed.select, $filter: parsed.filter },
        }),
    }),
    makeTool({
      name: "certificate_delete",
      description: "Deletes the specified certificate.",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      schema: z.object({ ...certificateFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "DELETE",
          path: CERTIFICATE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "certificateName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "certificate_get",
      description: "Gets information about the specified certificate.",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      schema: z.object({ ...certificateFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: CERTIFICATE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "certificateName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "certificate_update",
      description: "Updates the properties of an existing certificate.",
      method: "PATCH",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Update",
      schema: z
        .object({ ...certificateFields, ...apiVersionFields, ifMatch, body: z.object({ properties: certificatePropertiesBody.optional() }).strict() })
        .strict(),
      execute: (parsed) =>
        call({
          method: "PATCH",
          path: CERTIFICATE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "certificateName"]),
          query: versionQuery(parsed.apiVersion),
          headers: parsed.ifMatch === undefined ? {} : { "If-Match": parsed.ifMatch },
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "certificate_create",
      description: "Creates a new certificate inside the specified account.",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Create",
      schema: z
        .object({
          ...certificateFields,
          ...apiVersionFields,
          ifMatch,
          ifNoneMatch,
          body: z.object({ properties: certificatePropertiesBody }).strict(),
        })
        .strict(),
      execute: (parsed) => {
        const headers: Record<string, string> = {};
        if (parsed.ifMatch !== undefined) {
          headers["If-Match"] = parsed.ifMatch;
        }
        if (parsed.ifNoneMatch !== undefined) {
          headers["If-None-Match"] = parsed.ifNoneMatch;
        }
        return call({
          method: "PUT",
          path: CERTIFICATE_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "certificateName"]),
          query: versionQuery(parsed.apiVersion),
          headers,
          body: parsed.body,
        });
      },
    }),
    makeTool({
      name: "certificate_cancel_deletion",
      description: "Cancels a failed deletion of a certificate from the specified account.",
      method: "POST",
      path: `${CERTIFICATE_PATH}/cancelDelete`,
      operationId: "Certificate_CancelDeletion",
      schema: z.object({ ...certificateFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${CERTIFICATE_PATH}/cancelDelete`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "certificateName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "batch_account_get_keys",
      description: "Gets the account keys for the specified Batch account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "BatchAccount_GetKeys",
      schema: z.object({ ...accountFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${ACCOUNT_PATH}/listKeys`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "pool_list_by_batch_account",
      description: "Lists all of the pools in the specified account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/pools`,
      operationId: "Pool_ListByBatchAccount",
      schema: z
        .object({
          ...accountFields,
          ...apiVersionFields,
          maxresults: z.number().int().positive().optional(),
          select: z.string().optional().describe("Comma separated list of properties to return."),
          filter: z.string().optional().describe("OData filter expression."),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: `${ACCOUNT_PATH}/pools`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: { ...versionQuery(parsed.apiVersion), maxresults: parsed.maxresults, $select: parsed.select, $filter: parsed.filter },
        }),
    }),
    makeTool({
      name: "pool_delete",
      description: "Deletes the specified pool.",
      method: "DELETE",
      path: POOL_PATH,
      operationId: "Pool_Delete",
      schema: z.object({ ...poolFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "DELETE",
          path: POOL_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "poolName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "pool_get",
      description: "Gets information about the specified pool.",
      method: "GET",
      path: POOL_PATH,
      operationId: "Pool_Get",
      schema: z.object({ ...poolFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "GET",
          path: POOL_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "poolName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "pool_update",
      description: "Updates the properties of an existing pool.",
      method: "PATCH",
      path: POOL_PATH,
      operationId: "Pool_Update",
      schema: z
        .object({
          ...poolFields,
          ...apiVersionFields,
          ifMatch,
          body: z.object({ properties: z.record(z.unknown()).optional() }).strict(),
        })
        .strict(),
      execute: (parsed) =>
        call({
          method: "PATCH",
          path: POOL_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "poolName"]),
          query: versionQuery(parsed.apiVersion),
          headers: parsed.ifMatch === undefined ? {} : { "If-Match": parsed.ifMatch },
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "pool_create",
      description: "Creates a new pool inside the specified account.",
      method: "PUT",
      path: POOL_PATH,
      operationId: "Pool_Create",
      schema: z
        .object({
          ...poolFields,
          ...apiVersionFields,
          ifMatch,
          ifNoneMatch,
          body: z.object({ properties: z.record(z.unknown()).optional() }).strict(),
        })
        .strict(),
      execute: (parsed) => {
        const headers: Record<string, string> = {};
        if (parsed.ifMatch !== undefined) {
          headers["If-Match"] = parsed.ifMatch;
        }
        if (parsed.ifNoneMatch !== undefined) {
          headers["If-None-Match"] = parsed.ifNoneMatch;
        }
        return call({
          method: "PUT",
          path: POOL_PATH,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "poolName"]),
          query: versionQuery(parsed.apiVersion),
          headers,
          body: parsed.body,
        });
      },
    }),
    makeTool({
      name: "pool_disable_auto_scale",
      description: "Disables automatic scaling for a pool.",
      method: "POST",
      path: `${POOL_PATH}/disableAutoScale`,
      operationId: "Pool_DisableAutoScale",
      schema: z.object({ ...poolFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${POOL_PATH}/disableAutoScale`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "poolName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "pool_stop_resize",
      description: "Stops an ongoing resize operation on the pool.",
      method: "POST",
      path: `${POOL_PATH}/stopResize`,
      operationId: "Pool_StopResize",
      schema: z.object({ ...poolFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${POOL_PATH}/stopResize`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName", "poolName"]),
          query: versionQuery(parsed.apiVersion),
        }),
    }),
    makeTool({
      name: "batch_account_regenerate_key",
      description: "Regenerates the specified account key for the Batch account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKeys`,
      operationId: "BatchAccount_RegenerateKey",
      schema: z
        .object({ ...accountFields, ...apiVersionFields, body: z.object({ keyName: z.enum(["Primary", "Secondary"]) }).strict() })
        .strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${ACCOUNT_PATH}/regenerateKeys`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
          body: parsed.body,
        }),
    }),
    makeTool({
      name: "batch_account_synchronize_auto_storage_keys",
      description: "Synchronizes access keys for the auto-storage account configured for the specified Batch account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/syncAutoStorageKeys`,
      operationId: "BatchAccount_SynchronizeAutoStorageKeys",
      schema: z.object({ ...accountFields, ...apiVersionFields }).strict(),
      execute: (parsed) =>
        call({
          method: "POST",
          path: `${ACCOUNT_PATH}/syncAutoStorageKeys`,
          pathParams: pickPath(parsed, ["subscriptionId", "resourceGroupName", "accountName"]),
          query: versionQuery(parsed.apiVersion),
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
