import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailabilityGroupListener,
  type AvailabilityGroupListenerListResult,
  type ClientOptions,
  type OperationListResult,
  type SqlVirtualMachine,
  type SqlVirtualMachineGroup,
  type SqlVirtualMachineGroupListResult,
  type SqlVirtualMachineGroupUpdate,
  type SqlVirtualMachineListResult,
  type SqlVirtualMachineUpdate,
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

/** Semantic MCP server exposing every operation of the SQL virtual machine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sqlvirtualmachine-sqlvm-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.SqlVirtualMachine/operations";
const SUBSCRIPTION_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups";
const SUBSCRIPTION_VMS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine";
const GROUP_PATH = `${RG}/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}`;
const LISTENER_PATH = `${GROUP_PATH}/availabilityGroupListeners/{availabilityGroupListenerName}`;
const GROUP_VMS_PATH = `${GROUP_PATH}/sqlVirtualMachines`;
const VM_PATH = `${RG}/sqlVirtualMachines/{sqlVirtualMachineName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group that contains the resource");

const sqlVirtualMachineGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the SQL virtual machine group");

const availabilityGroupListenerNameSchema = z
  .string()
  .min(1)
  .describe("Name of the availability group listener");

const sqlVirtualMachineNameSchema = z
  .string()
  .min(1)
  .describe("Name of the SQL virtual machine");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The child resources to include in the response");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const wsfcDomainProfileSchema = z
  .object({
    clusterBootstrapAccount: z.string().optional(),
    clusterOperatorAccount: z.string().optional(),
    domainFqdn: z.string().optional(),
    fileShareWitnessPath: z.string().optional(),
    ouPath: z.string().optional(),
    sqlServiceAccount: z.string().optional(),
    storageAccountPrimaryKey: z.string().optional(),
    storageAccountUrl: z.string().optional(),
  })
  .strict();

const groupPropertiesSchema = z
  .object({
    sqlImageOffer: z.string().optional(),
    sqlImageSku: z.enum(["Developer", "Enterprise"]).optional(),
    wsfcDomainProfile: wsfcDomainProfileSchema.optional(),
  })
  .strict();

const groupBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: groupPropertiesSchema.optional(),
  })
  .strict();

const groupUpdateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const privateIpAddressSchema = z
  .object({
    ipAddress: z.string().optional(),
    subnetResourceId: z.string().optional(),
  })
  .strict();

const loadBalancerConfigurationSchema = z
  .object({
    loadBalancerResourceId: z.string().optional(),
    privateIpAddress: privateIpAddressSchema.optional(),
    probePort: z.number().int().optional(),
    publicIpAddressResourceId: z.string().optional(),
    sqlVirtualMachineInstances: z.array(z.string()).optional(),
  })
  .strict();

const listenerPropertiesSchema = z
  .object({
    availabilityGroupName: z.string().optional(),
    createDefaultAvailabilityGroupIfNotExist: z.boolean().optional(),
    loadBalancerConfigurations: z.array(loadBalancerConfigurationSchema).optional(),
    port: z.number().int().optional(),
  })
  .strict();

const listenerBodySchema = z
  .object({
    properties: listenerPropertiesSchema.optional(),
  })
  .strict();

const autoBackupSettingsSchema = z
  .object({
    backupScheduleType: z.enum(["Manual", "Automated"]).optional(),
    backupSystemDbs: z.boolean().optional(),
    enable: z.boolean().optional(),
    enableEncryption: z.boolean().optional(),
    fullBackupFrequency: z.enum(["Daily", "Weekly"]).optional(),
    fullBackupStartTime: z.number().int().optional(),
    fullBackupWindowHours: z.number().int().optional(),
    logBackupFrequency: z.number().int().optional(),
    password: z.string().optional(),
    retentionPeriod: z.number().int().optional(),
    storageAccessKey: z.string().optional(),
    storageAccountUrl: z.string().optional(),
  })
  .strict();

const autoPatchingSettingsSchema = z
  .object({
    dayOfWeek: z
      .enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])
      .optional(),
    enable: z.boolean().optional(),
    maintenanceWindowDuration: z.number().int().optional(),
    maintenanceWindowStartingHour: z.number().int().optional(),
  })
  .strict();

const keyVaultCredentialSettingsSchema = z
  .object({
    azureKeyVaultUrl: z.string().optional(),
    credentialName: z.string().optional(),
    enable: z.boolean().optional(),
    servicePrincipalName: z.string().optional(),
    servicePrincipalSecret: z.string().optional(),
  })
  .strict();

const sqlStorageSettingsSchema = z
  .object({
    defaultFilePath: z.string().optional(),
    luns: z.array(z.number().int()).optional(),
  })
  .strict();

const serverConfigurationsManagementSettingsSchema = z
  .object({
    additionalFeaturesServerConfigurations: z
      .object({ isRServicesEnabled: z.boolean().optional() })
      .strict()
      .optional(),
    sqlConnectivityUpdateSettings: z
      .object({
        connectivityType: z.enum(["LOCAL", "PRIVATE", "PUBLIC"]).optional(),
        port: z.number().int().optional(),
        sqlAuthUpdatePassword: z.string().optional(),
        sqlAuthUpdateUserName: z.string().optional(),
      })
      .strict()
      .optional(),
    sqlStorageUpdateSettings: z
      .object({
        diskConfigurationType: z.enum(["NEW", "EXTEND", "ADD"]).optional(),
        diskCount: z.number().int().optional(),
        startingDeviceId: z.number().int().optional(),
      })
      .strict()
      .optional(),
    sqlWorkloadTypeUpdateSettings: z
      .object({ sqlWorkloadType: z.enum(["GENERAL", "OLTP", "DW"]).optional() })
      .strict()
      .optional(),
  })
  .strict();

const storageConfigurationSettingsSchema = z
  .object({
    diskConfigurationType: z.enum(["NEW", "EXTEND", "ADD"]).optional(),
    sqlDataSettings: sqlStorageSettingsSchema.optional(),
    sqlLogSettings: sqlStorageSettingsSchema.optional(),
    sqlTempDbSettings: sqlStorageSettingsSchema.optional(),
    storageWorkloadType: z.enum(["GENERAL", "OLTP", "DW"]).optional(),
  })
  .strict();

const wsfcDomainCredentialsSchema = z
  .object({
    clusterBootstrapAccountPassword: z.string().optional(),
    clusterOperatorAccountPassword: z.string().optional(),
    sqlServiceAccountPassword: z.string().optional(),
  })
  .strict();

const vmPropertiesSchema = z
  .object({
    autoBackupSettings: autoBackupSettingsSchema.optional(),
    autoPatchingSettings: autoPatchingSettingsSchema.optional(),
    keyVaultCredentialSettings: keyVaultCredentialSettingsSchema.optional(),
    serverConfigurationsManagementSettings: serverConfigurationsManagementSettingsSchema.optional(),
    sqlImageOffer: z.string().optional(),
    sqlImageSku: z.enum(["Developer", "Express", "Standard", "Enterprise", "Web"]).optional(),
    sqlManagement: z.enum(["Full", "LightWeight", "NoAgent"]).optional(),
    sqlServerLicenseType: z.enum(["PAYG", "AHUB", "DR"]).optional(),
    sqlVirtualMachineGroupResourceId: z.string().optional(),
    storageConfigurationSettings: storageConfigurationSettingsSchema.optional(),
    virtualMachineResourceId: z.string().optional(),
    wsfcDomainCredentials: wsfcDomainCredentialsSchema.optional(),
  })
  .strict();

const vmBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    identity: z.object({ type: z.enum(["SystemAssigned"]).optional() }).strict().optional(),
    properties: vmPropertiesSchema.optional(),
  })
  .strict();

const vmUpdateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlVirtualMachineGroupName: sqlVirtualMachineGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupBodySchemaWithPath = groupSchema.extend({ body: groupBodySchema }).strict();

const groupUpdateSchemaWithPath = groupSchema.extend({ body: groupUpdateBodySchema }).strict();

const listenerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlVirtualMachineGroupName: sqlVirtualMachineGroupNameSchema,
    availabilityGroupListenerName: availabilityGroupListenerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listenerBodySchemaWithPath = listenerSchema.extend({ body: listenerBodySchema }).strict();

const vmSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlVirtualMachineName: sqlVirtualMachineNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmBodySchemaWithPath = vmSchema.extend({ body: vmBodySchema }).strict();

const vmUpdateSchemaWithPath = vmSchema.extend({ body: vmUpdateBodySchema }).strict();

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
      description: `Lists all of the available SQL Rest API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sql_virtual_machine_groups_list",
      description: `Gets all SQL virtual machine groups in a subscription from GET ${SUBSCRIPTION_GROUPS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_GROUPS_PATH,
      operationId: "SqlVirtualMachineGroups_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SqlVirtualMachineGroupListResult> =>
          client.sqlVirtualMachineGroupsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machines_list",
      description: `Gets all SQL virtual machines in a subscription from GET ${SUBSCRIPTION_VMS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_VMS_PATH,
      operationId: "SqlVirtualMachines_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SqlVirtualMachineListResult> =>
          client.sqlVirtualMachinesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machine_groups_list_by_resource_group",
      description: `Gets all SQL virtual machine groups in a resource group from GET ${RG}/sqlVirtualMachineGroups.`,
      method: "GET",
      path: `${RG}/sqlVirtualMachineGroups`,
      operationId: "SqlVirtualMachineGroups_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<SqlVirtualMachineGroupListResult> =>
          client.sqlVirtualMachineGroupsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machine_groups_get",
      description: `Gets a SQL virtual machine group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "SqlVirtualMachineGroups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<SqlVirtualMachineGroup> =>
          client.sqlVirtualMachineGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machine_groups_create_or_update",
      description: `Creates or updates a SQL virtual machine group via PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "SqlVirtualMachineGroups_CreateOrUpdate",
      inputSchema: groupBodySchemaWithPath,
      handler: (input) =>
        run(groupBodySchemaWithPath, input, async (parsed): Promise<SqlVirtualMachineGroup> =>
          client.sqlVirtualMachineGroupsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "sql_virtual_machine_groups_update",
      description: `Updates SQL virtual machine group tags via PATCH ${GROUP_PATH}.`,
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "SqlVirtualMachineGroups_Update",
      inputSchema: groupUpdateSchemaWithPath,
      handler: (input) =>
        run(groupUpdateSchemaWithPath, input, async (parsed): Promise<SqlVirtualMachineGroup> =>
          client.sqlVirtualMachineGroupsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as SqlVirtualMachineGroupUpdate
          )
        ),
    },
    {
      name: "sql_virtual_machine_groups_delete",
      description: `Deletes a SQL virtual machine group via DELETE ${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "SqlVirtualMachineGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<undefined> =>
          client.sqlVirtualMachineGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "availability_group_listeners_list_by_group",
      description: `Lists all availability group listeners in a SQL virtual machine group from GET ${GROUP_PATH}/availabilityGroupListeners.`,
      method: "GET",
      path: `${GROUP_PATH}/availabilityGroupListeners`,
      operationId: "AvailabilityGroupListeners_ListByGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<AvailabilityGroupListenerListResult> =>
          client.availabilityGroupListenersListByGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "availability_group_listeners_get",
      description: `Gets an availability group listener from GET ${LISTENER_PATH}.`,
      method: "GET",
      path: LISTENER_PATH,
      operationId: "AvailabilityGroupListeners_Get",
      inputSchema: listenerSchema,
      handler: (input) =>
        run(listenerSchema, input, async (parsed): Promise<AvailabilityGroupListener> =>
          client.availabilityGroupListenersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
            availabilityGroupListenerName: parsed.availabilityGroupListenerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "availability_group_listeners_create_or_update",
      description: `Creates or updates an availability group listener via PUT ${LISTENER_PATH}.`,
      method: "PUT",
      path: LISTENER_PATH,
      operationId: "AvailabilityGroupListeners_CreateOrUpdate",
      inputSchema: listenerBodySchemaWithPath,
      handler: (input) =>
        run(listenerBodySchemaWithPath, input, async (parsed): Promise<AvailabilityGroupListener> =>
          client.availabilityGroupListenersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
              availabilityGroupListenerName: parsed.availabilityGroupListenerName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as AvailabilityGroupListener
          )
        ),
    },
    {
      name: "availability_group_listeners_delete",
      description: `Deletes an availability group listener via DELETE ${LISTENER_PATH}.`,
      method: "DELETE",
      path: LISTENER_PATH,
      operationId: "AvailabilityGroupListeners_Delete",
      inputSchema: listenerSchema,
      handler: (input) =>
        run(listenerSchema, input, async (parsed): Promise<undefined> =>
          client.availabilityGroupListenersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
            availabilityGroupListenerName: parsed.availabilityGroupListenerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machines_list_by_sql_vm_group",
      description: `Gets the list of sql virtual machines in a SQL virtual machine group from GET ${GROUP_VMS_PATH}.`,
      method: "GET",
      path: GROUP_VMS_PATH,
      operationId: "SqlVirtualMachines_ListBySqlVmGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<SqlVirtualMachineListResult> =>
          client.sqlVirtualMachinesListBySqlVmGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineGroupName: parsed.sqlVirtualMachineGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machines_list_by_resource_group",
      description: `Gets all SQL virtual machines in a resource group from GET ${RG}/sqlVirtualMachines.`,
      method: "GET",
      path: `${RG}/sqlVirtualMachines`,
      operationId: "SqlVirtualMachines_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<SqlVirtualMachineListResult> =>
          client.sqlVirtualMachinesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machines_get",
      description: `Gets a SQL virtual machine from GET ${VM_PATH}.`,
      method: "GET",
      path: VM_PATH,
      operationId: "SqlVirtualMachines_Get",
      inputSchema: vmSchema,
      handler: (input) =>
        run(vmSchema, input, async (parsed): Promise<SqlVirtualMachine> =>
          client.sqlVirtualMachinesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineName: parsed.sqlVirtualMachineName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "sql_virtual_machines_create_or_update",
      description: `Creates or updates a SQL virtual machine via PUT ${VM_PATH}.`,
      method: "PUT",
      path: VM_PATH,
      operationId: "SqlVirtualMachines_CreateOrUpdate",
      inputSchema: vmBodySchemaWithPath,
      handler: (input) =>
        run(vmBodySchemaWithPath, input, async (parsed): Promise<SqlVirtualMachine> =>
          client.sqlVirtualMachinesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              sqlVirtualMachineName: parsed.sqlVirtualMachineName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as SqlVirtualMachine
          )
        ),
    },
    {
      name: "sql_virtual_machines_update",
      description: `Updates a SQL virtual machine via PATCH ${VM_PATH}.`,
      method: "PATCH",
      path: VM_PATH,
      operationId: "SqlVirtualMachines_Update",
      inputSchema: vmUpdateSchemaWithPath,
      handler: (input) =>
        run(vmUpdateSchemaWithPath, input, async (parsed): Promise<SqlVirtualMachine> =>
          client.sqlVirtualMachinesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              sqlVirtualMachineName: parsed.sqlVirtualMachineName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as SqlVirtualMachineUpdate
          )
        ),
    },
    {
      name: "sql_virtual_machines_delete",
      description: `Deletes a SQL virtual machine via DELETE ${VM_PATH}.`,
      method: "DELETE",
      path: VM_PATH,
      operationId: "SqlVirtualMachines_Delete",
      inputSchema: vmSchema,
      handler: (input) =>
        run(vmSchema, input, async (parsed): Promise<undefined> =>
          client.sqlVirtualMachinesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            sqlVirtualMachineName: parsed.sqlVirtualMachineName,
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
