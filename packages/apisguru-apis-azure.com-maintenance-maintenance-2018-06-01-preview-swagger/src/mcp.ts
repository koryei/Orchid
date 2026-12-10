import { z } from "zod";
import { MaintenanceClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID that uniquely identifies the subscription.");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name.");
const resourceName = z.string().min(1).describe("The resource identifier (name) of the target resource.");
const providerName = z.string().min(1).describe("The resource provider namespace, e.g. Microsoft.Compute.");
const resourceType = z.string().min(1).describe("The resource type, e.g. virtualMachineScaleSets.");
const resourceParentType = z
  .string()
  .min(1)
  .describe("The parent resource type, e.g. virtualMachineScaleSets.");
const resourceParentName = z.string().min(1).describe("The parent resource identifier.");
const applyUpdateName = z.string().min(1).describe("The unique applyUpdate identifier.");
const configurationAssignmentName = z
  .string()
  .min(1)
  .describe("The unique configuration assignment name.");

const maintenanceConfigurationPropertiesSchema = z
  .object({
    extensionProperties: z
      .record(z.string())
      .optional()
      .describe("Extension properties of the maintenance configuration."),
    maintenanceScope: z
      .enum(["All", "Host", "Resource", "InResource"])
      .optional()
      .describe("Scope of the maintenance configuration."),
    namespace: z.string().optional().describe("Namespace of the resource."),
  })
  .strict();

const maintenanceConfigurationSchema = z
  .object({
    location: z.string().optional().describe("Location of the resource."),
    properties: maintenanceConfigurationPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Tags of the resource."),
  })
  .strict();

const configurationAssignmentPropertiesSchema = z
  .object({
    maintenanceConfigurationId: z
      .string()
      .optional()
      .describe("The maintenance configuration resource id."),
    resourceId: z.string().optional().describe("The unique resource id."),
  })
  .strict();

const configurationAssignmentSchema = z
  .object({
    location: z.string().optional().describe("Location of the resource."),
    properties: configurationAssignmentPropertiesSchema.optional(),
  })
  .strict();

const parentScopeShape = {
  subscriptionId,
  resourceGroupName,
  providerName,
  resourceParentType,
  resourceParentName,
  resourceType,
  resourceName,
};

const resourceScopeShape = {
  subscriptionId,
  resourceGroupName,
  providerName,
  resourceType,
  resourceName,
};

const configurationScopeShape = {
  subscriptionId,
  resourceGroupName,
  resourceName,
};

export const OperationsListInput = z.object({}).strict();

export const MaintenanceConfigurationsListInput = z.object({ subscriptionId }).strict();

export const MaintenanceConfigurationsGetInput = z.object(configurationScopeShape).strict();

export const MaintenanceConfigurationsCreateOrUpdateInput = z
  .object({
    ...configurationScopeShape,
    body: maintenanceConfigurationSchema.describe("The maintenance configuration payload."),
  })
  .strict();

export const MaintenanceConfigurationsUpdateInput = z
  .object({
    ...configurationScopeShape,
    body: maintenanceConfigurationSchema.describe("The maintenance configuration patch payload."),
  })
  .strict();

export const MaintenanceConfigurationsDeleteInput = z.object(configurationScopeShape).strict();

export const ApplyUpdatesCreateOrUpdateParentInput = z.object(parentScopeShape).strict();

export const ApplyUpdatesGetParentInput = z.object({ ...parentScopeShape, applyUpdateName }).strict();

export const ConfigurationAssignmentsListParentInput = z.object(parentScopeShape).strict();

export const ConfigurationAssignmentsCreateOrUpdateParentInput = z
  .object({
    ...parentScopeShape,
    configurationAssignmentName,
    body: configurationAssignmentSchema.describe("The configuration assignment payload."),
  })
  .strict();

export const ConfigurationAssignmentsDeleteParentInput = z
  .object({ ...parentScopeShape, configurationAssignmentName })
  .strict();

export const UpdatesListParentInput = z.object(parentScopeShape).strict();

export const ApplyUpdatesCreateOrUpdateInput = z.object(resourceScopeShape).strict();

export const ApplyUpdatesGetInput = z.object({ ...resourceScopeShape, applyUpdateName }).strict();

export const ConfigurationAssignmentsListInput = z.object(resourceScopeShape).strict();

export const ConfigurationAssignmentsCreateOrUpdateInput = z
  .object({
    ...resourceScopeShape,
    configurationAssignmentName,
    body: configurationAssignmentSchema.describe("The configuration assignment payload."),
  })
  .strict();

export const ConfigurationAssignmentsDeleteInput = z
  .object({ ...resourceScopeShape, configurationAssignmentName })
  .strict();

export const UpdatesListInput = z.object(resourceScopeShape).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const CONFIGURATION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}";

const PARENT_PREFIX =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}";

const RESOURCE_PREFIX =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MaintenanceClient(options);
  return [
    {
      name: "maintenance_operations_list",
      description: "List the available operations supported by the Microsoft.Maintenance resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Maintenance/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "maintenance_configurations_list",
      description: "Get configuration records within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Maintenance/maintenanceConfigurations",
      operationId: "MaintenanceConfigurations_List",
      inputSchema: MaintenanceConfigurationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MaintenanceConfigurationsListInput.parse(input);
        return client.listMaintenanceConfigurations(parsed);
      },
    },
    {
      name: "maintenance_configurations_get",
      description: "Get a maintenance configuration record.",
      method: "GET",
      path: CONFIGURATION_PATH,
      operationId: "MaintenanceConfigurations_Get",
      inputSchema: MaintenanceConfigurationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MaintenanceConfigurationsGetInput.parse(input);
        return client.getMaintenanceConfiguration(parsed);
      },
    },
    {
      name: "maintenance_configurations_create_or_update",
      description: "Create or update a maintenance configuration record.",
      method: "PUT",
      path: CONFIGURATION_PATH,
      operationId: "MaintenanceConfigurations_CreateOrUpdate",
      inputSchema: MaintenanceConfigurationsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MaintenanceConfigurationsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateMaintenanceConfiguration(parsed);
      },
    },
    {
      name: "maintenance_configurations_update",
      description: "Patch a maintenance configuration record.",
      method: "PATCH",
      path: CONFIGURATION_PATH,
      operationId: "MaintenanceConfigurations_Update",
      inputSchema: MaintenanceConfigurationsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MaintenanceConfigurationsUpdateInput.parse(input);
        return client.updateMaintenanceConfiguration(parsed);
      },
    },
    {
      name: "maintenance_configurations_delete",
      description: "Delete a maintenance configuration record.",
      method: "DELETE",
      path: CONFIGURATION_PATH,
      operationId: "MaintenanceConfigurations_Delete",
      inputSchema: MaintenanceConfigurationsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MaintenanceConfigurationsDeleteInput.parse(input);
        return client.deleteMaintenanceConfiguration(parsed);
      },
    },
    {
      name: "maintenance_apply_updates_create_or_update_parent",
      description: "Apply maintenance updates to a resource with a parent.",
      method: "PUT",
      path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/default`,
      operationId: "ApplyUpdates_CreateOrUpdateParent",
      inputSchema: ApplyUpdatesCreateOrUpdateParentInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplyUpdatesCreateOrUpdateParentInput.parse(input);
        return client.createOrUpdateApplyUpdateParent(parsed);
      },
    },
    {
      name: "maintenance_apply_updates_get_parent",
      description: "Track maintenance updates to a resource with a parent.",
      method: "GET",
      path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`,
      operationId: "ApplyUpdates_GetParent",
      inputSchema: ApplyUpdatesGetParentInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplyUpdatesGetParentInput.parse(input);
        return client.getApplyUpdateParent(parsed);
      },
    },
    {
      name: "maintenance_configuration_assignments_list_parent",
      description: "List configuration assignments for a resource with a parent.",
      method: "GET",
      path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments`,
      operationId: "ConfigurationAssignments_ListParent",
      inputSchema: ConfigurationAssignmentsListParentInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationAssignmentsListParentInput.parse(input);
        return client.listConfigurationAssignmentsParent(parsed);
      },
    },
    {
      name: "maintenance_configuration_assignments_create_or_update_parent",
      description: "Register a configuration for a resource with a parent.",
      method: "PUT",
      path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
      operationId: "ConfigurationAssignments_CreateOrUpdateParent",
      inputSchema: ConfigurationAssignmentsCreateOrUpdateParentInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationAssignmentsCreateOrUpdateParentInput.parse(input);
        return client.createOrUpdateConfigurationAssignmentParent(parsed);
      },
    },
    {
      name: "maintenance_configuration_assignments_delete_parent",
      description: "Unregister a configuration for a resource with a parent.",
      method: "DELETE",
      path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
      operationId: "ConfigurationAssignments_DeleteParent",
      inputSchema: ConfigurationAssignmentsDeleteParentInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationAssignmentsDeleteParentInput.parse(input);
        return client.deleteConfigurationAssignmentParent(parsed);
      },
    },
    {
      name: "maintenance_updates_list_parent",
      description: "Get updates to a resource with a parent.",
      method: "GET",
      path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/updates`,
      operationId: "Updates_ListParent",
      inputSchema: UpdatesListParentInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UpdatesListParentInput.parse(input);
        return client.listUpdatesParent(parsed);
      },
    },
    {
      name: "maintenance_apply_updates_create_or_update",
      description: "Apply maintenance updates to a resource.",
      method: "PUT",
      path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/default`,
      operationId: "ApplyUpdates_CreateOrUpdate",
      inputSchema: ApplyUpdatesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplyUpdatesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateApplyUpdate(parsed);
      },
    },
    {
      name: "maintenance_apply_updates_get",
      description: "Track maintenance updates to a resource.",
      method: "GET",
      path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`,
      operationId: "ApplyUpdates_Get",
      inputSchema: ApplyUpdatesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplyUpdatesGetInput.parse(input);
        return client.getApplyUpdate(parsed);
      },
    },
    {
      name: "maintenance_configuration_assignments_list",
      description: "List configuration assignments for a resource.",
      method: "GET",
      path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments`,
      operationId: "ConfigurationAssignments_List",
      inputSchema: ConfigurationAssignmentsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationAssignmentsListInput.parse(input);
        return client.listConfigurationAssignments(parsed);
      },
    },
    {
      name: "maintenance_configuration_assignments_create_or_update",
      description: "Register a configuration for a resource.",
      method: "PUT",
      path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
      operationId: "ConfigurationAssignments_CreateOrUpdate",
      inputSchema: ConfigurationAssignmentsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationAssignmentsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateConfigurationAssignment(parsed);
      },
    },
    {
      name: "maintenance_configuration_assignments_delete",
      description: "Unregister a configuration for a resource.",
      method: "DELETE",
      path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
      operationId: "ConfigurationAssignments_Delete",
      inputSchema: ConfigurationAssignmentsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationAssignmentsDeleteInput.parse(input);
        return client.deleteConfigurationAssignment(parsed);
      },
    },
    {
      name: "maintenance_updates_list",
      description: "Get updates to a resource.",
      method: "GET",
      path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/updates`,
      operationId: "Updates_List",
      inputSchema: UpdatesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UpdatesListInput.parse(input);
        return client.listUpdates(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
