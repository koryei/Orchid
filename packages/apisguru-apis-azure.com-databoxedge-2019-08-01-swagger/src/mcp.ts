import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Data Box Edge API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-databoxedge-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscription = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default when omitted");
const resourceGroup = z
  .string()
  .min(1)
  .optional()
  .describe("Azure resource group name; falls back to the client default when omitted");
const deviceName = z.string().min(1).describe("The Data Box Edge / Gateway device name");
const childName = z.string().min(1).describe("Name of the child resource addressed by the operation");
const storageAccountName = z.string().min(1).describe("The storage account name on the device");
const containerName = z.string().min(1).describe("The container name inside the storage account");
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData $filter expression, e.g. \"location eq 'westus'\"");
const expand = z
  .string()
  .min(1)
  .optional()
  .describe("OData $expand expression, e.g. details");

const asymmetricSecret = z
  .object({
    value: z.string().min(1),
    encryptionAlgorithm: z.string().min(1),
    encryptionCertThumbprint: z.string().optional(),
  })
  .strict();

function objectShape<S extends z.ZodRawShape>(shape: S): z.ZodObject<S, "strict"> {
  return z.object(shape).strict();
}

const emptySchema = objectShape({});
const subscriptionExpandSchema = objectShape({ subscriptionId: subscription, expand });
const subscriptionFilterSchema = objectShape({ subscriptionId: subscription, filter });
const resourceGroupExpandSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  expand,
});
const deviceSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
});
const namedDeviceSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
});
const deviceListFilterSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  filter,
});
const storageAccountSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  storageAccountName,
});
const containerSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  storageAccountName,
  containerName,
});

const deviceBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  body: z
    .object({
      location: z.string().min(1),
      etag: z.string().optional(),
      sku: z.object({ name: z.string().optional(), tier: z.string().optional() }).strict().optional(),
      tags: z.record(z.string()).optional(),
      properties: z.record(z.unknown()).optional(),
    })
    .strict()
    .describe("The Data Box Edge device resource object"),
});
const devicePatchSchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  body: z
    .object({ tags: z.record(z.string()).optional() })
    .strict()
    .describe("Patch payload (tags) for the device"),
});
const bandwidthBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  body: z
    .object({
      properties: z
        .object({
          days: z.array(z.string().min(1)),
          rateInMbps: z.number().int(),
          start: z.string().min(1),
          stop: z.string().min(1),
        })
        .strict(),
    })
    .strict()
    .describe("The bandwidth schedule to create or update"),
});
const orderBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  body: z.record(z.unknown()).describe("The order resource to create or update"),
});
const roleBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  body: z
    .object({ kind: z.string().min(1), properties: z.record(z.unknown()).optional() })
    .strict()
    .describe("The role to create or update"),
});
const shareBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  body: z
    .object({
      properties: z
        .object({
          accessProtocol: z.string().min(1),
          monitoringStatus: z.string().min(1),
          shareStatus: z.string().min(1),
          dataPolicy: z.string().optional(),
          description: z.string().optional(),
          azureContainerInfo: z.record(z.unknown()).optional(),
          clientAccessRights: z.array(z.record(z.unknown())).optional(),
          userAccessRights: z.array(z.record(z.unknown())).optional(),
        })
        .strict(),
    })
    .strict()
    .describe("The share to create or update"),
});
const credentialBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  body: z
    .object({
      properties: z
        .object({
          alias: z.string().min(1),
          accountType: z.string().min(1),
          sslStatus: z.string().min(1),
          accountKey: asymmetricSecret.optional(),
          blobDomainName: z.string().optional(),
          connectionString: z.string().optional(),
          storageAccountId: z.string().optional(),
          userName: z.string().optional(),
        })
        .strict(),
    })
    .strict()
    .describe("The storage account credential to create or update"),
});
const storageAccountBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  storageAccountName,
  body: z
    .object({
      properties: z
        .object({
          dataPolicy: z.string().optional(),
          description: z.string().optional(),
          storageAccountCredentialId: z.string().optional(),
          storageAccountStatus: z.string().optional(),
        })
        .strict(),
    })
    .strict()
    .describe("The storage account to create or update"),
});
const containerBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  storageAccountName,
  containerName,
  body: z
    .object({
      properties: z
        .object({
          dataFormat: z.string().min(1),
          refreshDetails: z.record(z.unknown()).optional(),
        })
        .strict(),
    })
    .strict()
    .describe("The container to create or update"),
});
const triggerBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  body: z
    .object({ kind: z.string().min(1), properties: z.record(z.unknown()).optional() })
    .strict()
    .describe("The trigger to create or update"),
});
const userBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  body: z
    .object({
      properties: z
        .object({
          userType: z.string().min(1),
          encryptedPassword: asymmetricSecret.optional(),
          shareAccessRights: z.array(z.record(z.unknown())).optional(),
        })
        .strict(),
    })
    .strict()
    .describe("The user to create or update"),
});
const securitySettingsBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  body: z
    .object({
      properties: z
        .object({
          deviceAdminPassword: asymmetricSecret,
        })
        .strict(),
    })
    .strict()
    .describe("The security settings payload with the new admin password"),
});
const uploadCertificateBodySchema = objectShape({
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  body: z
    .object({
      properties: z
        .object({
          authenticationType: z.string().optional(),
          certificate: z.string().min(1),
        })
        .strict(),
    })
    .strict()
    .describe("The certificate upload request"),
});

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

function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool<Schema> {
  return { name, description, method, path, operationId, inputSchema, handler };
}

const DEVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      "operations_list",
      "List all supported Data Box Edge resource-provider operations.",
      "GET",
      "/providers/Microsoft.DataBoxEdge/operations",
      "Operations_List",
      emptySchema,
      (input) => run(emptySchema, input, () => client.operationsList())
    ),
    tool(
      "devices_list_by_subscription",
      "List every Data Box Edge / Data Box Gateway device in a subscription.",
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices",
      "Devices_ListBySubscription",
      subscriptionExpandSchema,
      (input) =>
        run(subscriptionExpandSchema, input, (parsed) =>
          client.devicesListBySubscription({ subscriptionId: parsed.subscriptionId, expand: parsed.expand })
        )
    ),
    tool(
      "skus_list",
      "List the available SKUs and their regional availability for Data Box Edge.",
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus",
      "Skus_List",
      subscriptionFilterSchema,
      (input) =>
        run(subscriptionFilterSchema, input, (parsed) =>
          client.skusList({ subscriptionId: parsed.subscriptionId, filter: parsed.filter })
        )
    ),
    tool(
      "devices_list_by_resource_group",
      "List every Data Box Edge / Data Box Gateway device in a resource group.",
      "GET",
      DEVICES,
      "Devices_ListByResourceGroup",
      resourceGroupExpandSchema,
      (input) =>
        run(resourceGroupExpandSchema, input, (parsed) =>
          client.devicesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expand: parsed.expand,
          })
        )
    ),
    tool(
      "devices_delete",
      "Delete a Data Box Edge / Data Box Gateway device.",
      "DELETE",
      `${DEVICES}/{deviceName}`,
      "Devices_Delete",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, async (parsed) => {
          await client.devicesDelete(parsed);
          return { deleted: true, deviceName: parsed.deviceName };
        })
    ),
    tool(
      "devices_get",
      "Get the properties of a Data Box Edge / Data Box Gateway device.",
      "GET",
      `${DEVICES}/{deviceName}`,
      "Devices_Get",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.devicesGet(parsed))
    ),
    tool(
      "devices_update",
      "Modify the tags of an existing Data Box Edge / Data Box Gateway resource.",
      "PATCH",
      `${DEVICES}/{deviceName}`,
      "Devices_Update",
      devicePatchSchema,
      (input) =>
        run(devicePatchSchema, input, (parsed) =>
          client.devicesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            body: parsed.body,
          })
        )
    ),
    tool(
      "devices_create_or_update",
      "Create or update a Data Box Edge / Data Box Gateway resource.",
      "PUT",
      `${DEVICES}/{deviceName}`,
      "Devices_CreateOrUpdate",
      deviceBodySchema,
      (input) =>
        run(deviceBodySchema, input, (parsed) =>
          client.devicesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            body: parsed.body,
          })
        )
    ),
    tool(
      "devices_download_updates",
      "Download available updates onto a Data Box Edge / Data Box Gateway device.",
      "POST",
      `${DEVICES}/{deviceName}/downloadUpdates`,
      "Devices_DownloadUpdates",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, async (parsed) => {
          await client.devicesDownloadUpdates(parsed);
          return { accepted: true, deviceName: parsed.deviceName };
        })
    ),
    tool(
      "devices_get_extended_information",
      "Get the extended information (encryption key material) of a device.",
      "POST",
      `${DEVICES}/{deviceName}/getExtendedInformation`,
      "Devices_GetExtendedInformation",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.devicesGetExtendedInformation(parsed))
    ),
    tool(
      "devices_install_updates",
      "Install downloaded updates on a Data Box Edge / Data Box Gateway device.",
      "POST",
      `${DEVICES}/{deviceName}/installUpdates`,
      "Devices_InstallUpdates",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, async (parsed) => {
          await client.devicesInstallUpdates(parsed);
          return { accepted: true, deviceName: parsed.deviceName };
        })
    ),
    tool(
      "devices_get_network_settings",
      "Get the network settings of a Data Box Edge / Data Box Gateway device.",
      "GET",
      `${DEVICES}/{deviceName}/networkSettings/default`,
      "Devices_GetNetworkSettings",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.devicesGetNetworkSettings(parsed))
    ),
    tool(
      "devices_scan_for_updates",
      "Scan a Data Box Edge / Data Box Gateway device for available updates.",
      "POST",
      `${DEVICES}/{deviceName}/scanForUpdates`,
      "Devices_ScanForUpdates",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, async (parsed) => {
          await client.devicesScanForUpdates(parsed);
          return { accepted: true, deviceName: parsed.deviceName };
        })
    ),
    tool(
      "devices_create_or_update_security_settings",
      "Update the security settings (admin password) of a device.",
      "POST",
      `${DEVICES}/{deviceName}/securitySettings/default/update`,
      "Devices_CreateOrUpdateSecuritySettings",
      securitySettingsBodySchema,
      (input) =>
        run(securitySettingsBodySchema, input, async (parsed) => {
          await client.devicesCreateOrUpdateSecuritySettings({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            body: parsed.body,
          });
          return { updated: true, deviceName: parsed.deviceName };
        })
    ),
    tool(
      "devices_get_update_summary",
      "Get the update availability and progress summary of a device.",
      "GET",
      `${DEVICES}/{deviceName}/updateSummary/default`,
      "Devices_GetUpdateSummary",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.devicesGetUpdateSummary(parsed))
    ),
    tool(
      "devices_upload_certificate",
      "Upload the registration certificate for a Data Box Edge device.",
      "POST",
      `${DEVICES}/{deviceName}/uploadCertificate`,
      "Devices_UploadCertificate",
      uploadCertificateBodySchema,
      (input) =>
        run(uploadCertificateBodySchema, input, (parsed) =>
          client.devicesUploadCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            body: parsed.body,
          })
        )
    ),
    tool(
      "alerts_list_by_data_box_edge_device",
      "List every alert raised on a Data Box Edge / Data Box Gateway device.",
      "GET",
      `${DEVICES}/{deviceName}/alerts`,
      "Alerts_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.alertsListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "alerts_get",
      "Get a single alert of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/alerts/{name}`,
      "Alerts_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.alertsGet(parsed))
    ),
    tool(
      "bandwidth_schedules_list_by_data_box_edge_device",
      "List the bandwidth schedules of a device.",
      "GET",
      `${DEVICES}/{deviceName}/bandwidthSchedules`,
      "BandwidthSchedules_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, (parsed) => client.bandwidthSchedulesListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "bandwidth_schedules_delete",
      "Delete a bandwidth schedule of a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/bandwidthSchedules/{name}`,
      "BandwidthSchedules_Delete",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.bandwidthSchedulesDelete(parsed);
          return { deleted: true, name: parsed.name };
        })
    ),
    tool(
      "bandwidth_schedules_get",
      "Get a bandwidth schedule of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/bandwidthSchedules/{name}`,
      "BandwidthSchedules_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.bandwidthSchedulesGet(parsed))
    ),
    tool(
      "bandwidth_schedules_create_or_update",
      "Create or update a bandwidth schedule of a device.",
      "PUT",
      `${DEVICES}/{deviceName}/bandwidthSchedules/{name}`,
      "BandwidthSchedules_CreateOrUpdate",
      bandwidthBodySchema,
      (input) =>
        run(bandwidthBodySchema, input, (parsed) =>
          client.bandwidthSchedulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            name: parsed.name,
            body: parsed.body,
          })
        )
    ),
    tool(
      "jobs_get",
      "Get the details of a job running on a device.",
      "GET",
      `${DEVICES}/{deviceName}/jobs/{name}`,
      "Jobs_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.jobsGet(parsed))
    ),
    tool(
      "operations_status_get",
      "Get the status of a long-running operation on a device.",
      "GET",
      `${DEVICES}/{deviceName}/operationsStatus/{name}`,
      "OperationsStatus_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.operationsStatusGet(parsed))
    ),
    tool(
      "nodes_list_by_data_box_edge_device",
      "List the nodes currently configured under a Data Box Edge device.",
      "GET",
      `${DEVICES}/{deviceName}/nodes`,
      "Nodes_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.nodesListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "orders_list_by_data_box_edge_device",
      "List all orders related to a Data Box Edge / Data Box Gateway device.",
      "GET",
      `${DEVICES}/{deviceName}/orders`,
      "Orders_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.ordersListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "orders_delete",
      "Delete the order related to a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/orders/default`,
      "Orders_Delete",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, async (parsed) => {
          await client.ordersDelete(parsed);
          return { deleted: true, deviceName: parsed.deviceName };
        })
    ),
    tool(
      "orders_get",
      "Get the order of a device.",
      "GET",
      `${DEVICES}/{deviceName}/orders/default`,
      "Orders_Get",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.ordersGet(parsed))
    ),
    tool(
      "orders_create_or_update",
      "Create or update the order of a device.",
      "PUT",
      `${DEVICES}/{deviceName}/orders/default`,
      "Orders_CreateOrUpdate",
      orderBodySchema,
      (input) =>
        run(orderBodySchema, input, (parsed) =>
          client.ordersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            body: parsed.body,
          })
        )
    ),
    tool(
      "roles_list_by_data_box_edge_device",
      "List all roles configured on a device.",
      "GET",
      `${DEVICES}/{deviceName}/roles`,
      "Roles_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.rolesListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "roles_delete",
      "Delete a role from a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/roles/{name}`,
      "Roles_Delete",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.rolesDelete(parsed);
          return { deleted: true, name: parsed.name };
        })
    ),
    tool(
      "roles_get",
      "Get a specific role of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/roles/{name}`,
      "Roles_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.rolesGet(parsed))
    ),
    tool(
      "roles_create_or_update",
      "Create or update a role on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/roles/{name}`,
      "Roles_CreateOrUpdate",
      roleBodySchema,
      (input) =>
        run(roleBodySchema, input, (parsed) =>
          client.rolesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            name: parsed.name,
            body: parsed.body,
          })
        )
    ),
    tool(
      "shares_list_by_data_box_edge_device",
      "List all shares on a Data Box Edge / Data Box Gateway device.",
      "GET",
      `${DEVICES}/{deviceName}/shares`,
      "Shares_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) => run(deviceSchema, input, (parsed) => client.sharesListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "shares_delete",
      "Delete a share from a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/shares/{name}`,
      "Shares_Delete",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.sharesDelete(parsed);
          return { deleted: true, name: parsed.name };
        })
    ),
    tool(
      "shares_get",
      "Get a share of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/shares/{name}`,
      "Shares_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.sharesGet(parsed))
    ),
    tool(
      "shares_create_or_update",
      "Create a new share or update an existing share on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/shares/{name}`,
      "Shares_CreateOrUpdate",
      shareBodySchema,
      (input) =>
        run(shareBodySchema, input, (parsed) =>
          client.sharesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            name: parsed.name,
            body: parsed.body,
          })
        )
    ),
    tool(
      "shares_refresh",
      "Refresh share metadata with data from the cloud.",
      "POST",
      `${DEVICES}/{deviceName}/shares/{name}/refresh`,
      "Shares_Refresh",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.sharesRefresh(parsed);
          return { accepted: true, name: parsed.name };
        })
    ),
    tool(
      "storage_account_credentials_list_by_data_box_edge_device",
      "List all storage account credentials of a device.",
      "GET",
      `${DEVICES}/{deviceName}/storageAccountCredentials`,
      "StorageAccountCredentials_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, (parsed) =>
          client.storageAccountCredentialsListByDataBoxEdgeDevice(parsed)
        )
    ),
    tool(
      "storage_account_credentials_delete",
      "Delete a storage account credential from a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/storageAccountCredentials/{name}`,
      "StorageAccountCredentials_Delete",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.storageAccountCredentialsDelete(parsed);
          return { deleted: true, name: parsed.name };
        })
    ),
    tool(
      "storage_account_credentials_get",
      "Get a storage account credential of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/storageAccountCredentials/{name}`,
      "StorageAccountCredentials_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.storageAccountCredentialsGet(parsed))
    ),
    tool(
      "storage_account_credentials_create_or_update",
      "Create or update a storage account credential on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/storageAccountCredentials/{name}`,
      "StorageAccountCredentials_CreateOrUpdate",
      credentialBodySchema,
      (input) =>
        run(credentialBodySchema, input, (parsed) =>
          client.storageAccountCredentialsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            name: parsed.name,
            body: parsed.body,
          })
        )
    ),
    tool(
      "storage_accounts_list_by_data_box_edge_device",
      "List all storage accounts registered on a device.",
      "GET",
      `${DEVICES}/{deviceName}/storageAccounts`,
      "StorageAccounts_ListByDataBoxEdgeDevice",
      deviceSchema,
      (input) =>
        run(deviceSchema, input, (parsed) => client.storageAccountsListByDataBoxEdgeDevice(parsed))
    ),
    tool(
      "storage_accounts_delete",
      "Delete a storage account from a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}`,
      "StorageAccounts_Delete",
      storageAccountSchema,
      (input) =>
        run(storageAccountSchema, input, async (parsed) => {
          await client.storageAccountsDelete(parsed);
          return { deleted: true, storageAccountName: parsed.storageAccountName };
        })
    ),
    tool(
      "storage_accounts_get",
      "Get a storage account of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}`,
      "StorageAccounts_Get",
      storageAccountSchema,
      (input) => run(storageAccountSchema, input, (parsed) => client.storageAccountsGet(parsed))
    ),
    tool(
      "storage_accounts_create_or_update",
      "Create a new storage account or update an existing one on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}`,
      "StorageAccounts_CreateOrUpdate",
      storageAccountBodySchema,
      (input) =>
        run(storageAccountBodySchema, input, (parsed) =>
          client.storageAccountsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            storageAccountName: parsed.storageAccountName,
            body: parsed.body,
          })
        )
    ),
    tool(
      "containers_list_by_storage_account",
      "List all containers of a storage account on a device.",
      "GET",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers`,
      "Containers_ListByStorageAccount",
      storageAccountSchema,
      (input) => run(storageAccountSchema, input, (parsed) => client.containersListByStorageAccount(parsed))
    ),
    tool(
      "containers_delete",
      "Delete a container from a storage account on a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      "Containers_Delete",
      containerSchema,
      (input) =>
        run(containerSchema, input, async (parsed) => {
          await client.containersDelete(parsed);
          return { deleted: true, containerName: parsed.containerName };
        })
    ),
    tool(
      "containers_get",
      "Get a container of a storage account by name.",
      "GET",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      "Containers_Get",
      containerSchema,
      (input) => run(containerSchema, input, (parsed) => client.containersGet(parsed))
    ),
    tool(
      "containers_create_or_update",
      "Create a new container or update an existing one on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      "Containers_CreateOrUpdate",
      containerBodySchema,
      (input) =>
        run(containerBodySchema, input, (parsed) =>
          client.containersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            storageAccountName: parsed.storageAccountName,
            containerName: parsed.containerName,
            body: parsed.body,
          })
        )
    ),
    tool(
      "containers_refresh",
      "Refresh container metadata with data from the cloud.",
      "POST",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}/refresh`,
      "Containers_Refresh",
      containerSchema,
      (input) =>
        run(containerSchema, input, async (parsed) => {
          await client.containersRefresh(parsed);
          return { accepted: true, containerName: parsed.containerName };
        })
    ),
    tool(
      "triggers_list_by_data_box_edge_device",
      "List all triggers configured on a device.",
      "GET",
      `${DEVICES}/{deviceName}/triggers`,
      "Triggers_ListByDataBoxEdgeDevice",
      deviceListFilterSchema,
      (input) =>
        run(deviceListFilterSchema, input, (parsed) =>
          client.triggersListByDataBoxEdgeDevice({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            filter: parsed.filter,
          })
        )
    ),
    tool(
      "triggers_delete",
      "Delete a trigger from a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/triggers/{name}`,
      "Triggers_Delete",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.triggersDelete(parsed);
          return { deleted: true, name: parsed.name };
        })
    ),
    tool(
      "triggers_get",
      "Get a specific trigger of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/triggers/{name}`,
      "Triggers_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.triggersGet(parsed))
    ),
    tool(
      "triggers_create_or_update",
      "Create or update a trigger on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/triggers/{name}`,
      "Triggers_CreateOrUpdate",
      triggerBodySchema,
      (input) =>
        run(triggerBodySchema, input, (parsed) =>
          client.triggersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            name: parsed.name,
            body: parsed.body,
          })
        )
    ),
    tool(
      "users_list_by_data_box_edge_device",
      "List all users registered on a device.",
      "GET",
      `${DEVICES}/{deviceName}/users`,
      "Users_ListByDataBoxEdgeDevice",
      deviceListFilterSchema,
      (input) =>
        run(deviceListFilterSchema, input, (parsed) =>
          client.usersListByDataBoxEdgeDevice({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            filter: parsed.filter,
          })
        )
    ),
    tool(
      "users_delete",
      "Delete a user from a device.",
      "DELETE",
      `${DEVICES}/{deviceName}/users/{name}`,
      "Users_Delete",
      namedDeviceSchema,
      (input) =>
        run(namedDeviceSchema, input, async (parsed) => {
          await client.usersDelete(parsed);
          return { deleted: true, name: parsed.name };
        })
    ),
    tool(
      "users_get",
      "Get a user of a device by name.",
      "GET",
      `${DEVICES}/{deviceName}/users/{name}`,
      "Users_Get",
      namedDeviceSchema,
      (input) => run(namedDeviceSchema, input, (parsed) => client.usersGet(parsed))
    ),
    tool(
      "users_create_or_update",
      "Create a new user or update an existing user on a device.",
      "PUT",
      `${DEVICES}/{deviceName}/users/{name}`,
      "Users_CreateOrUpdate",
      userBodySchema,
      (input) =>
        run(userBodySchema, input, (parsed) =>
          client.usersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            deviceName: parsed.deviceName,
            name: parsed.name,
            body: parsed.body,
          })
        )
    ),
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
