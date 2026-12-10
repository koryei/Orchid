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

const SERVER_NAME = "apisguru-apis-azure.com-databoxedge-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.DataBoxEdge/operations";
const SUBSCRIPTION_DEVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
const DEVICES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
const DEVICE_PATH = `${DEVICES_PATH}/{deviceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter; defaults to 2019-07-01");

const expandSchema = z
  .string()
  .optional()
  .describe("$expand=details to populate extra fields, or $skipToken=<token> to page results");

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID");
const resourceGroupNameSchema = z.string().min(1).describe("The resource group name");
const deviceNameSchema = z.string().min(1).describe("The device name");
const nameSchema = z.string().min(1).describe("The child resource name");

const deviceScope = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  deviceName: deviceNameSchema,
  apiVersion: apiVersionSchema,
};

const namedScope = { ...deviceScope, name: nameSchema };

const operationsInputSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const subscriptionListInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema, expand: expandSchema })
  .strict();
const groupListInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
    expand: expandSchema,
  })
  .strict();
const deviceInputSchema = z.object(deviceScope).strict();
const triggersListInputSchema = z.object({ ...deviceScope, expand: expandSchema }).strict();
const namedInputSchema = z.object(namedScope).strict();

const asymmetricEncryptedSecretSchema = z
  .object({
    value: z.string().describe("The value of the secret"),
    encryptionAlgorithm: z.enum(["None", "AES256", "RSAES_PKCS1_v_1_5"]),
    encryptionCertThumbprint: z.string().optional(),
  })
  .strict();

const skuSchema = z
  .object({ name: z.enum(["Gateway", "Edge"]).optional(), tier: z.enum(["Standard"]).optional() })
  .strict();

const tagsSchema = z.record(z.string(), z.string());

const dataBoxEdgeDeviceSchema = z
  .object({
    location: z.string().min(1).describe("The Azure region of the device"),
    etag: z.string().optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        dataBoxEdgeDeviceStatus: z
          .enum([
            "ReadyToSetup",
            "Online",
            "Offline",
            "NeedsAttention",
            "Disconnected",
            "PartiallyDisconnected",
            "Maintenance",
          ])
          .optional(),
        description: z.string().optional(),
        friendlyName: z.string().optional(),
        modelDescription: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const dataBoxEdgeDevicePatchSchema = z.object({ tags: tagsSchema.optional() }).strict();

const bandwidthScheduleSchema = z
  .object({
    properties: z
      .object({
        start: z.string().describe("The start time of the schedule in UTC"),
        stop: z.string().describe("The stop time of the schedule in UTC"),
        rateInMbps: z.number().int().describe("The bandwidth rate in Mbps"),
        days: z.array(
          z.enum(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"])
        ),
      })
      .strict(),
  })
  .strict();

const orderSchema = z
  .object({
    properties: z
      .object({
        contactInformation: z
          .object({
            contactPerson: z.string().min(1),
            companyName: z.string().min(1),
            phone: z.string().min(1),
            emailList: z.array(z.string()),
          })
          .strict(),
        shippingAddress: z
          .object({
            addressLine1: z.string().min(1),
            addressLine2: z.string().optional(),
            addressLine3: z.string().optional(),
            city: z.string().min(1),
            state: z.string().min(1),
            country: z.string().min(1),
            postalCode: z.string().min(1),
          })
          .strict(),
        currentStatus: z
          .object({
            status: z.enum([
              "Untracked",
              "AwaitingFulfilment",
              "AwaitingPreparation",
              "AwaitingShipment",
              "Shipped",
              "Arriving",
              "Delivered",
              "ReplacementRequested",
              "LostDevice",
              "Declined",
              "ReturnInitiated",
              "AwaitingReturnShipment",
              "ShippedBack",
              "CollectedAtMicrosoft",
            ]),
            comments: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const roleSchema = z
  .object({
    kind: z.enum(["IOT", "ASA", "Functions", "Cognitive"]).describe("The role type"),
    properties: z.record(z.string(), z.unknown()).optional().describe("Role specific properties"),
  })
  .strict();

const securitySettingsSchema = z
  .object({
    properties: z.object({ deviceAdminPassword: asymmetricEncryptedSecretSchema }).strict(),
  })
  .strict();

const shareSchema = z
  .object({
    properties: z
      .object({
        shareStatus: z.enum(["Offline", "Unknown", "OK", "Updating", "NeedsAttention"]),
        monitoringStatus: z.enum(["Enabled", "Disabled"]),
        accessProtocol: z.enum(["SMB", "NFS"]),
        azureContainerInfo: z
          .object({
            storageAccountCredentialId: z.string().min(1),
            containerName: z.string().min(1),
            dataFormat: z.enum(["BlockBlob", "PageBlob", "AzureFile"]),
          })
          .strict()
          .optional(),
        clientAccessRights: z
          .array(
            z
              .object({
                client: z.string().min(1),
                accessPermission: z.enum(["NoAccess", "ReadOnly", "ReadWrite"]),
              })
              .strict()
          )
          .optional(),
        dataPolicy: z.enum(["Cloud", "Local"]).optional(),
        description: z.string().optional(),
        userAccessRights: z
          .array(
            z
              .object({
                userId: z.string().min(1),
                accessType: z.enum(["Change", "Read", "Custom"]),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

const storageAccountCredentialSchema = z
  .object({
    properties: z
      .object({
        alias: z.string().min(1),
        sslStatus: z.enum(["Enabled", "Disabled"]),
        accountType: z.enum(["GeneralPurposeStorage", "BlobStorage"]),
        accountKey: asymmetricEncryptedSecretSchema.optional(),
        blobDomainName: z.string().optional(),
        connectionString: z.string().optional(),
        storageAccountId: z.string().optional(),
        userName: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const triggerSchema = z
  .object({
    kind: z.enum(["FileEvent", "PeriodicTimerEvent"]).describe("The trigger kind"),
    properties: z.record(z.string(), z.unknown()).optional().describe("Trigger specific properties"),
  })
  .strict();

const uploadCertificateRequestSchema = z
  .object({
    properties: z
      .object({
        authenticationType: z.enum(["Invalid", "AzureActiveDirectory"]).optional(),
        certificate: z.string().min(1).describe("The base64 encoded certificate raw data"),
      })
      .strict(),
  })
  .strict();

const userSchema = z
  .object({
    properties: z
      .object({
        encryptedPassword: asymmetricEncryptedSecretSchema.optional(),
        shareAccessRights: z
          .array(
            z
              .object({
                shareId: z.string().min(1),
                accessType: z.enum(["Change", "Read", "Custom"]),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

const deviceBodyInputSchema = z.object({ ...deviceScope, body: dataBoxEdgeDeviceSchema }).strict();
const devicePatchInputSchema = z.object({ ...deviceScope, body: dataBoxEdgeDevicePatchSchema }).strict();
const bandwidthBodyInputSchema = z.object({ ...namedScope, body: bandwidthScheduleSchema }).strict();
const orderBodyInputSchema = z.object({ ...deviceScope, body: orderSchema }).strict();
const roleBodyInputSchema = z.object({ ...namedScope, body: roleSchema }).strict();
const securityBodyInputSchema = z.object({ ...deviceScope, body: securitySettingsSchema }).strict();
const shareBodyInputSchema = z.object({ ...namedScope, body: shareSchema }).strict();
const sacBodyInputSchema = z.object({ ...namedScope, body: storageAccountCredentialSchema }).strict();
const triggerBodyInputSchema = z.object({ ...namedScope, body: triggerSchema }).strict();
const uploadBodyInputSchema = z.object({ ...deviceScope, body: uploadCertificateRequestSchema }).strict();
const userBodyInputSchema = z.object({ ...namedScope, body: userSchema }).strict();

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

function makeTool<Schema extends z.ZodTypeAny>(
  config: {
    readonly name: string;
    readonly description: string;
    readonly method: string;
    readonly path: string;
    readonly operationId: string;
    readonly inputSchema: Schema;
  },
  run: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...config,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = config.inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await run(parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "operations_list",
        description: "List all the supported Data Box Edge operations.",
        method: "GET",
        path: OPERATIONS_PATH,
        operationId: "Operations_List",
        inputSchema: operationsInputSchema,
      },
      (p) => client.operationsList({ apiVersion: p.apiVersion })
    ),
    makeTool(
      {
        name: "devices_list_by_subscription",
        description: "Gets all the Data Box Edge/Data Box Gateway devices in a subscription.",
        method: "GET",
        path: SUBSCRIPTION_DEVICES_PATH,
        operationId: "Devices_ListBySubscription",
        inputSchema: subscriptionListInputSchema,
      },
      (p) =>
        client.devicesListBySubscription({
          subscriptionId: p.subscriptionId,
          apiVersion: p.apiVersion,
          expand: p.expand,
        })
    ),
    makeTool(
      {
        name: "devices_list_by_resource_group",
        description: "Gets all the Data Box Edge/Data Box Gateway devices in a resource group.",
        method: "GET",
        path: DEVICES_PATH,
        operationId: "Devices_ListByResourceGroup",
        inputSchema: groupListInputSchema,
      },
      (p) =>
        client.devicesListByResourceGroup({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
          expand: p.expand,
        })
    ),
    makeTool(
      {
        name: "devices_delete",
        description: "Deletes the Data Box Edge/Data Box Gateway device.",
        method: "DELETE",
        path: DEVICE_PATH,
        operationId: "Devices_Delete",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_get",
        description: "Gets the properties of the Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: DEVICE_PATH,
        operationId: "Devices_Get",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_update",
        description: "Modifies a Data Box Edge/Data Box Gateway resource.",
        method: "PATCH",
        path: DEVICE_PATH,
        operationId: "Devices_Update",
        inputSchema: devicePatchInputSchema,
      },
      (p) =>
        client.devicesUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "devices_create_or_update",
        description: "Creates or updates a Data Box Edge/Data Box Gateway resource.",
        method: "PUT",
        path: DEVICE_PATH,
        operationId: "Devices_CreateOrUpdate",
        inputSchema: deviceBodyInputSchema,
      },
      (p) =>
        client.devicesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "alerts_list_by_data_box_edge_device",
        description: "Gets all the alerts for a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/alerts`,
        operationId: "Alerts_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.alertsListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "alerts_get",
        description: "Gets an alert by name.",
        method: "GET",
        path: `${DEVICE_PATH}/alerts/{name}`,
        operationId: "Alerts_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.alertsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "bandwidth_schedules_list_by_data_box_edge_device",
        description: "Gets all the bandwidth schedules for a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/bandwidthSchedules`,
        operationId: "BandwidthSchedules_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.bandwidthSchedulesListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "bandwidth_schedules_delete",
        description: "Deletes the specified bandwidth schedule.",
        method: "DELETE",
        path: `${DEVICE_PATH}/bandwidthSchedules/{name}`,
        operationId: "BandwidthSchedules_Delete",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.bandwidthSchedulesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "bandwidth_schedules_get",
        description: "Gets the properties of the specified bandwidth schedule.",
        method: "GET",
        path: `${DEVICE_PATH}/bandwidthSchedules/{name}`,
        operationId: "BandwidthSchedules_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.bandwidthSchedulesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "bandwidth_schedules_create_or_update",
        description: "Creates or updates a bandwidth schedule.",
        method: "PUT",
        path: `${DEVICE_PATH}/bandwidthSchedules/{name}`,
        operationId: "BandwidthSchedules_CreateOrUpdate",
        inputSchema: bandwidthBodyInputSchema,
      },
      (p) =>
        client.bandwidthSchedulesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "devices_download_updates",
        description: "Downloads the updates on a Data Box Edge/Data Box Gateway device.",
        method: "POST",
        path: `${DEVICE_PATH}/downloadUpdates`,
        operationId: "Devices_DownloadUpdates",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesDownloadUpdates({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_get_extended_information",
        description: "Gets additional information for the specified Data Box Edge/Data Box Gateway device.",
        method: "POST",
        path: `${DEVICE_PATH}/getExtendedInformation`,
        operationId: "Devices_GetExtendedInformation",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesGetExtendedInformation({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_install_updates",
        description: "Installs the updates on the Data Box Edge/Data Box Gateway device.",
        method: "POST",
        path: `${DEVICE_PATH}/installUpdates`,
        operationId: "Devices_InstallUpdates",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesInstallUpdates({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "jobs_get",
        description: "Gets the details of a specified job on a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/jobs/{name}`,
        operationId: "Jobs_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.jobsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_get_network_settings",
        description: "Gets the network settings of the specified Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/networkSettings/default`,
        operationId: "Devices_GetNetworkSettings",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesGetNetworkSettings({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "nodes_list_by_data_box_edge_device",
        description: "Gets all the nodes currently configured under this Data Box Edge device.",
        method: "GET",
        path: `${DEVICE_PATH}/nodes`,
        operationId: "Nodes_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.nodesListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "operations_status_get",
        description: "Gets the details of a specified job on a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/operationsStatus/{name}`,
        operationId: "OperationsStatus_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.operationsStatusGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "orders_list_by_data_box_edge_device",
        description: "Lists all the orders related to a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/orders`,
        operationId: "Orders_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.ordersListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "orders_delete",
        description: "Deletes the order related to the device.",
        method: "DELETE",
        path: `${DEVICE_PATH}/orders/default`,
        operationId: "Orders_Delete",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.ordersDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "orders_get",
        description: "Gets a specific order by name.",
        method: "GET",
        path: `${DEVICE_PATH}/orders/default`,
        operationId: "Orders_Get",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.ordersGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "orders_create_or_update",
        description: "Creates or updates an order.",
        method: "PUT",
        path: `${DEVICE_PATH}/orders/default`,
        operationId: "Orders_CreateOrUpdate",
        inputSchema: orderBodyInputSchema,
      },
      (p) =>
        client.ordersCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "roles_list_by_data_box_edge_device",
        description: "Lists all the roles configured in a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/roles`,
        operationId: "Roles_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.rolesListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "roles_delete",
        description: "Deletes the role on the device.",
        method: "DELETE",
        path: `${DEVICE_PATH}/roles/{name}`,
        operationId: "Roles_Delete",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.rolesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "roles_get",
        description: "Gets a specific role by name.",
        method: "GET",
        path: `${DEVICE_PATH}/roles/{name}`,
        operationId: "Roles_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.rolesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "roles_create_or_update",
        description: "Create or update a role.",
        method: "PUT",
        path: `${DEVICE_PATH}/roles/{name}`,
        operationId: "Roles_CreateOrUpdate",
        inputSchema: roleBodyInputSchema,
      },
      (p) =>
        client.rolesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "devices_scan_for_updates",
        description: "Scans for updates on a Data Box Edge/Data Box Gateway device.",
        method: "POST",
        path: `${DEVICE_PATH}/scanForUpdates`,
        operationId: "Devices_ScanForUpdates",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesScanForUpdates({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_create_or_update_security_settings",
        description: "Updates the security settings on a Data Box Edge/Data Box Gateway device.",
        method: "POST",
        path: `${DEVICE_PATH}/securitySettings/default/update`,
        operationId: "Devices_CreateOrUpdateSecuritySettings",
        inputSchema: securityBodyInputSchema,
      },
      (p) =>
        client.devicesCreateOrUpdateSecuritySettings({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "shares_list_by_data_box_edge_device",
        description: "Lists all the shares in a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/shares`,
        operationId: "Shares_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.sharesListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "shares_delete",
        description: "Deletes the share on the Data Box Edge/Data Box Gateway device.",
        method: "DELETE",
        path: `${DEVICE_PATH}/shares/{name}`,
        operationId: "Shares_Delete",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.sharesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "shares_get",
        description: "Gets a share by name.",
        method: "GET",
        path: `${DEVICE_PATH}/shares/{name}`,
        operationId: "Shares_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.sharesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "shares_create_or_update",
        description: "Creates a new share or updates an existing share on the device.",
        method: "PUT",
        path: `${DEVICE_PATH}/shares/{name}`,
        operationId: "Shares_CreateOrUpdate",
        inputSchema: shareBodyInputSchema,
      },
      (p) =>
        client.sharesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "shares_refresh",
        description: "Refreshes the share metadata with the data from the cloud.",
        method: "POST",
        path: `${DEVICE_PATH}/shares/{name}/refresh`,
        operationId: "Shares_Refresh",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.sharesRefresh({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "storage_account_credentials_list_by_data_box_edge_device",
        description: "Gets all the storage account credentials in a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/storageAccountCredentials`,
        operationId: "StorageAccountCredentials_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.storageAccountCredentialsListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "storage_account_credentials_delete",
        description: "Deletes the storage account credential.",
        method: "DELETE",
        path: `${DEVICE_PATH}/storageAccountCredentials/{name}`,
        operationId: "StorageAccountCredentials_Delete",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.storageAccountCredentialsDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "storage_account_credentials_get",
        description: "Gets the properties of the specified storage account credential.",
        method: "GET",
        path: `${DEVICE_PATH}/storageAccountCredentials/{name}`,
        operationId: "StorageAccountCredentials_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.storageAccountCredentialsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "storage_account_credentials_create_or_update",
        description: "Creates or updates the storage account credential.",
        method: "PUT",
        path: `${DEVICE_PATH}/storageAccountCredentials/{name}`,
        operationId: "StorageAccountCredentials_CreateOrUpdate",
        inputSchema: sacBodyInputSchema,
      },
      (p) =>
        client.storageAccountCredentialsCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "triggers_list_by_data_box_edge_device",
        description: "Lists all the triggers configured in the device.",
        method: "GET",
        path: `${DEVICE_PATH}/triggers`,
        operationId: "Triggers_ListByDataBoxEdgeDevice",
        inputSchema: triggersListInputSchema,
      },
      (p) =>
        client.triggersListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
          expand: p.expand,
        })
    ),
    makeTool(
      {
        name: "triggers_delete",
        description: "Deletes the trigger on the gateway device.",
        method: "DELETE",
        path: `${DEVICE_PATH}/triggers/{name}`,
        operationId: "Triggers_Delete",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.triggersDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "triggers_get",
        description: "Get a specific trigger by name.",
        method: "GET",
        path: `${DEVICE_PATH}/triggers/{name}`,
        operationId: "Triggers_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.triggersGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "triggers_create_or_update",
        description: "Creates or updates a trigger.",
        method: "PUT",
        path: `${DEVICE_PATH}/triggers/{name}`,
        operationId: "Triggers_CreateOrUpdate",
        inputSchema: triggerBodyInputSchema,
      },
      (p) =>
        client.triggersCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "devices_get_update_summary",
        description:
          "Gets information about the availability of updates based on the last scan of the device, " +
          "including any ongoing download or install jobs.",
        method: "GET",
        path: `${DEVICE_PATH}/updateSummary/default`,
        operationId: "Devices_GetUpdateSummary",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.devicesGetUpdateSummary({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "devices_upload_certificate",
        description: "Uploads registration certificate for the device.",
        method: "POST",
        path: `${DEVICE_PATH}/uploadCertificate`,
        operationId: "Devices_UploadCertificate",
        inputSchema: uploadBodyInputSchema,
      },
      (p) =>
        client.devicesUploadCertificate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    makeTool(
      {
        name: "users_list_by_data_box_edge_device",
        description: "Gets all the users registered on a Data Box Edge/Data Box Gateway device.",
        method: "GET",
        path: `${DEVICE_PATH}/users`,
        operationId: "Users_ListByDataBoxEdgeDevice",
        inputSchema: deviceInputSchema,
      },
      (p) =>
        client.usersListByDataBoxEdgeDevice({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "users_delete",
        description: "Deletes the user on a Data Box Edge/Data Box Gateway device.",
        method: "DELETE",
        path: `${DEVICE_PATH}/users/{name}`,
        operationId: "Users_Delete",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.usersDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "users_get",
        description: "Gets the properties of the specified user.",
        method: "GET",
        path: `${DEVICE_PATH}/users/{name}`,
        operationId: "Users_Get",
        inputSchema: namedInputSchema,
      },
      (p) =>
        client.usersGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
        })
    ),
    makeTool(
      {
        name: "users_create_or_update",
        description: "Creates a new user or updates an existing user's information on the device.",
        method: "PUT",
        path: `${DEVICE_PATH}/users/{name}`,
        operationId: "Users_CreateOrUpdate",
        inputSchema: userBodyInputSchema,
      },
      (p) =>
        client.usersCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          deviceName: p.deviceName,
          name: p.name,
          apiVersion: p.apiVersion,
          body: p.body,
        })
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
