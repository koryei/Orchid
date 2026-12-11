import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactBody,
  type AccountParams,
  type AccountSasParameters,
  type BlobRestoreParameters,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ListAccountSasResponse,
  type ListServiceSasResponse,
  type ManagementPolicy,
  type ManagementPolicyParams,
  type OperationListResult,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionParams,
  type PrivateLinkResourceListResult,
  type ServiceSasParameters,
  type StorageAccount,
  type StorageAccountCheckNameAvailabilityParameters,
  type StorageAccountCreateParameters,
  type StorageAccountListKeysResult,
  type StorageAccountListResult,
  type StorageAccountRegenerateKeyParameters,
  type StorageAccountUpdateParameters,
  type StorageSkuListResult,
  type UsageListResult,
} from "./client";
import { guardTool } from "./guards";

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

/** Semantic MCP server exposing every operation of the Azure Storage management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Storage/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;
const POLICY_PATH = `${ACCOUNT_PATH}/managementPolicies/{managementPolicyName}`;
const CONNECTION_PATH = `${ACCOUNT_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`;

/** A path-safe name: no traversal segments, slashes, CRLF or control characters. */
const PATH_SAFE = /^(?!.*\.\.)[^/\\\u0000-\u001f\u007f]+$/;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .regex(PATH_SAFE)
  .describe("The name of the resource group within the subscription (case insensitive)");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]+$/)
  .describe("The storage account name: 3-24 lower-case letters and numbers");

const managementPolicyNameSchema = z
  .enum(["default"])
  .describe("The name of the storage account management policy; it is always 'default'");

const privateEndpointConnectionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(PATH_SAFE)
  .describe("The name of the private endpoint connection associated with the storage account");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9]+$/)
  .describe("The Azure location of the storage resource, for example eastus2");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9A-Za-z-]+$/)
  .optional()
  .describe("API version override (defaults to 2019-06-01)");

const expandAccountSchema = z
  .enum(["geoReplicationStats", "blobRestoreStatus"])
  .optional()
  .describe("Expands account properties; only geoReplicationStats and blobRestoreStatus are supported");

const expandKeysSchema = z.enum(["kerb"]).optional().describe("Lists Kerberos keys when set to 'kerb'");

const providerOnlySchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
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

const accountGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    expand: expandAccountSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    expand: expandKeysSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    managementPolicyName: managementPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const privateEndpointConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const skuSchema = z
  .object({
    name: z
      .enum([
        "Standard_LRS",
        "Standard_GRS",
        "Standard_RAGRS",
        "Standard_ZRS",
        "Premium_LRS",
        "Premium_ZRS",
        "Standard_GZRS",
        "Standard_RAGZRS",
      ])
      .optional()
      .describe("The SKU name of the storage account"),
    tier: z.enum(["Standard", "Premium"]).optional().describe("The SKU tier"),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().min(1).optional(),
    tenantId: z.string().min(1).optional(),
    type: z.enum(["SystemAssigned"]).optional().describe("The identity type"),
  })
  .strict();

const kindSchema = z
  .enum(["Storage", "StorageV2", "BlobStorage", "FileStorage", "BlockBlobStorage"])
  .describe("The kind of storage account");

const tagsSchema = z.record(z.string().max(512)).optional().describe("Resource tags");

const checkNameBodySchema = z
  .object({
    name: z.string().min(3).max(24).describe("The storage account name to check"),
    type: z
      .enum(["Microsoft.Storage/storageAccounts"])
      .describe("The resource type of the storage account"),
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    parameters: checkNameBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: z
      .object({
        identity: identitySchema.optional(),
        kind: kindSchema,
        location: z.string().min(1).max(64).describe("The geo-location of the storage account"),
        properties: z.record(z.unknown()).optional().describe("The storage account properties"),
        sku: skuSchema,
        tags: tagsSchema,
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: z
      .object({
        identity: identitySchema.optional(),
        kind: kindSchema.optional(),
        properties: z.record(z.unknown()).optional(),
        sku: skuSchema.optional(),
        tags: tagsSchema,
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: z
      .object({
        keyToSign: z.string().max(256).optional(),
        signedExpiry: z.string().min(1).max(64).describe("The time at which the SAS becomes invalid"),
        signedIp: z.string().max(64).optional().describe("An IP address or range accepted by the SAS"),
        signedPermission: z.string().min(1).max(16).describe("The signed permissions, for example rwdlacup"),
        signedProtocol: z.enum(["https,http", "https"]).optional(),
        signedResourceTypes: z.string().min(1).max(16).describe("The signed resource types, for example sco"),
        signedServices: z.string().min(1).max(16).describe("The signed services, for example bqtf"),
        signedStart: z.string().max(64).optional().describe("The time at which the SAS becomes valid"),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceSasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: z
      .object({
        canonicalizedResource: z.string().min(1).max(2048).describe("The canonical path to the signed resource"),
        endPk: z.string().max(256).optional(),
        endRk: z.string().max(256).optional(),
        keyToSign: z.string().max(256).optional(),
        rscc: z.string().max(256).optional(),
        rscd: z.string().max(256).optional(),
        rsce: z.string().max(256).optional(),
        rscl: z.string().max(256).optional(),
        rsct: z.string().max(256).optional(),
        signedExpiry: z.string().max(64).optional(),
        signedIdentifier: z.string().max(64).optional(),
        signedIp: z.string().max(64).optional(),
        signedPermission: z.string().max(16).optional(),
        signedProtocol: z.enum(["https,http", "https"]).optional(),
        signedResource: z.enum(["b", "c", "f", "s"]).optional(),
        signedStart: z.string().max(64).optional(),
        startPk: z.string().max(256).optional(),
        startRk: z.string().max(256).optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementPolicyBodySchema = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    properties: z
      .object({
        lastModifiedTime: z.string().max(64).optional(),
        policy: z.record(z.unknown()).describe("The lifecycle policy rules document"),
      })
      .strict(),
  })
  .strict();

const managementPolicyPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    managementPolicyName: managementPolicyNameSchema,
    parameters: managementPolicyBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const privateLinkServiceConnectionStateSchema = z
  .object({
    actionRequired: z.string().max(256).optional(),
    description: z.string().max(1024).optional(),
    status: z.enum(["Pending", "Approved", "Rejected"]).optional(),
  })
  .strict();

const privateEndpointConnectionBodySchema = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().max(1024).optional() }).strict().optional(),
        privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema,
        provisioningState: z.enum(["Succeeded", "Creating", "Deleting", "Failed"]).optional(),
      })
      .strict(),
  })
  .strict();

const privateEndpointPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    parameters: privateEndpointConnectionBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: z
      .object({
        keyName: z.string().min(1).max(16).describe("The key to regenerate: key1, key2, kerb1 or kerb2"),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const restoreBlobRangesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: z
      .object({
        blobRanges: z
          .array(
            z
              .object({
                startRange: z.string().max(1024).describe("Blob start range; empty means account start"),
                endRange: z.string().max(1024).describe("Blob end range; empty means account end"),
              })
              .strict()
          )
          .min(1)
          .max(256),
        timeToRestore: z.string().min(1).max(64).describe("Restore blobs to the specified time"),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = String(redactBody(raw));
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

function accountParams(parsed: {
  subscriptionId?: string;
  resourceGroupName: string;
  accountName: string;
}): AccountParams {
  return { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: readonly McpTool[] = [
    {
      name: "operations_list",
      description: "Lists all of the available Storage REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: providerOnlySchema,
      handler: (input) =>
        run(providerOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_check_name_availability",
      description: "Checks that the storage account name is valid and is not already in use.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/checkNameAvailability`,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: StorageAccountCheckNameAvailabilityParameters = parsed.parameters;
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "usages_list_by_location",
      description: "Gets the current usage count and the limit for the resources of a location.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/locations/{location}/usages`,
      operationId: "Usages_ListByLocation",
      inputSchema: locationOnlySchema,
      handler: (input) =>
        run(locationOnlySchema, input, async (parsed): Promise<UsageListResult> =>
          client.listUsages(parsed.location, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "skus_list",
      description: "Lists the available SKUs supported by Microsoft.Storage for the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/skus`,
      operationId: "Skus_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<StorageSkuListResult> =>
          client.listSkus({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list",
      description: "Lists all the storage accounts available under the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/storageAccounts`,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.listStorageAccounts({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: "Lists all the storage accounts available under the given resource group.",
      method: "GET",
      path: ACCOUNTS_PATH,
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Deletes a storage account in Microsoft Azure.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(accountParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "storage_accounts_get_properties",
      description: "Returns the properties for the specified storage account, including name, SKU and status.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountGetSchema,
      handler: (input) =>
        run(accountGetSchema, input, async (parsed): Promise<StorageAccount> =>
          client.getAccount(accountParams(parsed), parsed.expand, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_update",
      description: "Updates the SKU, encryption, access tier, custom domain or tags of a storage account.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed): Promise<StorageAccount> => {
          const body: StorageAccountUpdateParameters = parsed.parameters;
          return client.updateAccount(accountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "storage_accounts_create",
      description: "Asynchronously creates a new storage account with the specified parameters.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed): Promise<StorageAccount> => {
          const body: StorageAccountCreateParameters = parsed.account;
          return client.createAccount(accountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "Lists the SAS credentials of a storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/ListAccountSas`,
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSasSchema,
      handler: (input) =>
        run(accountSasSchema, input, async (parsed): Promise<ListAccountSasResponse> => {
          const body: AccountSasParameters = parsed.parameters;
          return client.listAccountSas(accountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "Lists the service SAS credentials of a specific resource.",
      method: "POST",
      path: `${ACCOUNT_PATH}/ListServiceSas`,
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSasSchema,
      handler: (input) =>
        run(serviceSasSchema, input, async (parsed): Promise<ListServiceSasResponse> => {
          const body: ServiceSasParameters = parsed.parameters;
          return client.listServiceSas(accountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "storage_accounts_failover",
      description: "Triggers a failover for a storage account in case of availability issues.",
      method: "POST",
      path: `${ACCOUNT_PATH}/failover`,
      operationId: "StorageAccounts_Failover",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<null> => {
          await client.failover(accountParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "storage_accounts_list_keys",
      description: "Lists the access keys or Kerberos keys for the specified storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountKeysSchema,
      handler: (input) =>
        run(accountKeysSchema, input, async (parsed): Promise<StorageAccountListKeysResult> =>
          client.listKeys(accountParams(parsed), parsed.expand, { apiVersion: parsed.apiVersion })
        ),
    },
  ];
  return tools.map(guardTool).concat(managementTools(client).map(guardTool));
}

function managementTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "management_policies_delete",
      description: "Deletes the management policy associated with the specified storage account.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "ManagementPolicies_Delete",
      inputSchema: managementPolicySchema,
      handler: (input) =>
        run(managementPolicySchema, input, async (parsed): Promise<null> => {
          const params: ManagementPolicyParams = {
            ...accountParams(parsed),
            managementPolicyName: parsed.managementPolicyName,
          };
          await client.deleteManagementPolicy(params, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "management_policies_get",
      description: "Gets the management policy associated with the specified storage account.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ManagementPolicies_Get",
      inputSchema: managementPolicySchema,
      handler: (input) =>
        run(managementPolicySchema, input, async (parsed): Promise<ManagementPolicy> => {
          const params: ManagementPolicyParams = {
            ...accountParams(parsed),
            managementPolicyName: parsed.managementPolicyName,
          };
          return client.getManagementPolicy(params, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "management_policies_create_or_update",
      description: "Sets the management policy for the specified storage account.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ManagementPolicies_CreateOrUpdate",
      inputSchema: managementPolicyPutSchema,
      handler: (input) =>
        run(managementPolicyPutSchema, input, async (parsed): Promise<ManagementPolicy> => {
          const params: ManagementPolicyParams = {
            ...accountParams(parsed),
            managementPolicyName: parsed.managementPolicyName,
          };
          return client.createManagementPolicy(params, parsed.parameters, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Deletes the specified private endpoint connection of a storage account.",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: privateEndpointConnectionSchema,
      handler: (input) =>
        run(privateEndpointConnectionSchema, input, async (parsed): Promise<null> => {
          const params: PrivateEndpointConnectionParams = {
            ...accountParams(parsed),
            privateEndpointConnectionName: parsed.privateEndpointConnectionName,
          };
          await client.deletePrivateEndpointConnection(params, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Gets the specified private endpoint connection associated with the storage account.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: privateEndpointConnectionSchema,
      handler: (input) =>
        run(privateEndpointConnectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> => {
          const params: PrivateEndpointConnectionParams = {
            ...accountParams(parsed),
            privateEndpointConnectionName: parsed.privateEndpointConnectionName,
          };
          return client.getPrivateEndpointConnection(params, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "private_endpoint_connections_put",
      description: "Updates the state of the specified private endpoint connection of a storage account.",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Put",
      inputSchema: privateEndpointPutSchema,
      handler: (input) =>
        run(privateEndpointPutSchema, input, async (parsed): Promise<PrivateEndpointConnection> => {
          const params: PrivateEndpointConnectionParams = {
            ...accountParams(parsed),
            privateEndpointConnectionName: parsed.privateEndpointConnectionName,
          };
          return client.putPrivateEndpointConnection(params, parsed.parameters, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "private_link_resources_list_by_storage_account",
      description: "Gets the private link resources that need to be created for a storage account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/privateLinkResources`,
      operationId: "PrivateLinkResources_ListByStorageAccount",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<PrivateLinkResourceListResult> =>
          client.listPrivateLinkResources(accountParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerates one of the access keys or Kerberos keys for the storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKey`,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<StorageAccountListKeysResult> => {
          const body: StorageAccountRegenerateKeyParameters = parsed.parameters;
          return client.regenerateKey(accountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "storage_accounts_restore_blob_ranges",
      description: "Restores blobs in the specified blob ranges.",
      method: "POST",
      path: `${ACCOUNT_PATH}/restoreBlobRanges`,
      operationId: "StorageAccounts_RestoreBlobRanges",
      inputSchema: restoreBlobRangesSchema,
      handler: (input) =>
        run(restoreBlobRangesSchema, input, async (parsed): Promise<BlobRestoreParameters> => {
          const body: BlobRestoreParameters = parsed.parameters;
          await client.restoreBlobRanges(accountParams(parsed), body, { apiVersion: parsed.apiVersion });
          return body;
        }),
    },
    {
      name: "storage_accounts_revoke_user_delegation_keys",
      description: "Revokes user delegation keys of a storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/revokeUserDelegationKeys`,
      operationId: "StorageAccounts_RevokeUserDelegationKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<null> => {
          await client.revokeUserDelegationKeys(accountParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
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
