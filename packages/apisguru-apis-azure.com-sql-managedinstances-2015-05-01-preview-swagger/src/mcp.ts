import { z } from "zod";
import { SqlManagedInstancesClient, type ClientOptions } from "./client.js";

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, typically a letter plus number code, e.g. GP_Gen5."),
    tier: z.string().min(1).optional().describe("The tier or edition of the SKU, e.g. GeneralPurpose."),
    family: z.string().min(1).optional().describe("The hardware generation family of the SKU, e.g. Gen5."),
    capacity: z.number().int().optional().describe("Capacity of the particular SKU (vCores)."),
    size: z.string().min(1).optional().describe("Size of the particular SKU."),
  })
  .strict();

const propertiesSchema = z
  .object({
    administratorLogin: z.string().min(1).optional().describe("Administrator username for the managed instance."),
    administratorLoginPassword: z
      .string()
      .min(1)
      .optional()
      .describe("The administrator login password (required for managed instance creation)."),
    collation: z.string().min(1).optional().describe("Collation of the managed instance."),
    dnsZone: z.string().min(1).optional().describe("The Dns Zone that the managed instance is in."),
    dnsZonePartner: z
      .string()
      .min(1)
      .optional()
      .describe("Resource id of another managed instance whose DNS zone this instance will share."),
    fullyQualifiedDomainName: z
      .string()
      .min(1)
      .optional()
      .describe("The fully qualified domain name of the managed instance."),
    instancePoolId: z.string().min(1).optional().describe("The Id of the instance pool this instance belongs to."),
    licenseType: z
      .enum(["LicenseIncluded", "BasePrice"])
      .optional()
      .describe("The license type of the managed instance."),
    managedInstanceCreateMode: z
      .enum(["Default", "PointInTimeRestore"])
      .optional()
      .describe("The managed instance creation mode."),
    proxyOverride: z
      .enum(["Proxy", "Redirect", "Default"])
      .optional()
      .describe("Connection type used for connecting to the instance."),
    publicDataEndpointEnabled: z
      .boolean()
      .optional()
      .describe("Whether or not the public data endpoint is enabled."),
    restorePointInTime: z
      .string()
      .min(1)
      .optional()
      .describe("Specifies the point in time (ISO8601 format) of the source database to restore."),
    sourceManagedInstanceId: z
      .string()
      .min(1)
      .optional()
      .describe("The resource identifier of the source managed instance for a create operation."),
    state: z.string().min(1).optional().describe("The state of the managed instance."),
    storageSizeInGB: z
      .number()
      .int()
      .min(32)
      .max(8192)
      .optional()
      .describe("Storage size in GB. Minimum 32, maximum 8192, increments of 32."),
    subnetId: z.string().min(1).optional().describe("Subnet resource ID for the managed instance."),
    timezoneId: z.string().min(1).optional().describe("Id of the timezone, e.g. 'Pacific Standard Time'."),
    vCores: z.number().int().optional().describe("The number of vCores. Allowed values: 8, 16, 24, 32, 40, 64, 80."),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().min(1).optional().describe("The Azure Active Directory principal id."),
    tenantId: z.string().min(1).optional().describe("The Azure Active Directory tenant id."),
    type: z
      .enum(["SystemAssigned"])
      .optional()
      .describe("The identity type. Set to 'SystemAssigned' to create and assign an AAD principal."),
  })
  .strict();

const managedInstanceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID."),
    name: z.string().min(1).optional().describe("Resource name."),
    type: z.string().min(1).optional().describe("Resource type."),
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema.optional(),
    identity: identitySchema.optional().describe("Azure Active Directory identity configuration for the resource."),
    properties: propertiesSchema.optional().describe("The properties of a managed instance."),
    sku: skuSchema.optional().describe("An ARM Resource SKU."),
  })
  .strict();

const managedInstanceUpdateSchema = z
  .object({
    properties: propertiesSchema.optional().describe("The properties of a managed instance."),
    sku: skuSchema.optional().describe("An ARM Resource SKU."),
    tags: tagsSchema.optional(),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const managedInstanceName = z.string().min(1).describe("The name of the managed instance.");

export const ManagedInstancesListInput = z.object({ subscriptionId }).strict();
export const ManagedInstancesListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ManagedInstancesGetInput = z
  .object({ subscriptionId, resourceGroupName, managedInstanceName })
  .strict();
export const ManagedInstancesDeleteInput = ManagedInstancesGetInput;
export const ManagedInstancesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    managedInstanceName,
    body: managedInstanceSchema.describe("The requested managed instance resource state."),
  })
  .strict();
export const ManagedInstancesUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    managedInstanceName,
    body: managedInstanceUpdateSchema.describe("The requested managed instance resource state."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new SqlManagedInstancesClient(options);
  return [
    {
      name: "sql_managed_instances_list",
      description: "Gets a list of all managed instances in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances",
      operationId: "ManagedInstances_List",
      inputSchema: ManagedInstancesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedInstancesListInput.parse(input);
        return client.listManagedInstances(parsed);
      },
    },
    {
      name: "sql_managed_instances_list_by_resource_group",
      description: "Gets a list of managed instances in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances",
      operationId: "ManagedInstances_ListByResourceGroup",
      inputSchema: ManagedInstancesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedInstancesListByResourceGroupInput.parse(input);
        return client.listManagedInstancesByResourceGroup(parsed);
      },
    },
    {
      name: "sql_managed_instances_get",
      description: "Gets a managed instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
      operationId: "ManagedInstances_Get",
      inputSchema: ManagedInstancesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedInstancesGetInput.parse(input);
        return client.getManagedInstance(parsed);
      },
    },
    {
      name: "sql_managed_instances_create_or_update",
      description: "Creates or updates a managed instance.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
      operationId: "ManagedInstances_CreateOrUpdate",
      inputSchema: ManagedInstancesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedInstancesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateManagedInstance(parsed);
      },
    },
    {
      name: "sql_managed_instances_update",
      description: "Updates a managed instance.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
      operationId: "ManagedInstances_Update",
      inputSchema: ManagedInstancesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedInstancesUpdateInput.parse(input);
        return client.updateManagedInstance(parsed);
      },
    },
    {
      name: "sql_managed_instances_delete",
      description: "Deletes a managed instance.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
      operationId: "ManagedInstances_Delete",
      inputSchema: ManagedInstancesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedInstancesDeleteInput.parse(input);
        await client.deleteManagedInstance(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
