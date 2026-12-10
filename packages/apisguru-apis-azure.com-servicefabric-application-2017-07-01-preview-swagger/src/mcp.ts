import { z } from "zod";
import { ServiceFabricApplicationClient, type ClientOptions } from "./client.js";

const proxyResourceFields = {
  id: z.string().min(1).optional().describe("Azure resource identifier (read-only)."),
  location: z.string().min(1).optional().describe("Azure resource location."),
  name: z.string().min(1).optional().describe("Azure resource name (read-only)."),
  type: z.string().min(1).optional().describe("Azure resource type (read-only)."),
};

const applicationTypeResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: z
      .object({ provisioningState: z.string().optional().describe("Current provisioning state.") })
      .strict()
      .optional()
      .describe("The application type name properties."),
  })
  .strict();

const applicationTypeParameterListSchema = z
  .record(z.string(), z.string())
  .describe("Application type parameters that can be overridden.");

const applicationTypeVersionResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: z
      .object({
        appPackageUrl: z.string().min(1).describe("The URL to the application package."),
        defaultParameterList: applicationTypeParameterListSchema.optional(),
      })
      .strict()
      .describe("The properties of the application type version resource."),
  })
  .strict();

const applicationMetricDescriptionSchema = z
  .object({
    MaximumCapacity: z.number().int().optional().describe("The maximum node capacity for the metric."),
    Name: z.string().min(1).optional().describe("The name of the metric."),
    ReservationCapacity: z.number().int().optional().describe("The node reservation capacity for the metric."),
    TotalApplicationCapacity: z.number().int().optional().describe("The total metric capacity for the application."),
  })
  .strict();

const armServiceTypeHealthPolicySchema = z
  .object({
    maxPercentUnhealthyPartitionsPerService: z.number().int().min(0).max(100).optional(),
    maxPercentUnhealthyReplicasPerPartition: z.number().int().min(0).max(100).optional(),
    maxPercentUnhealthyServices: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const armApplicationHealthPolicySchema = z
  .object({
    ConsiderWarningAsError: z.boolean().optional().describe("Treat warnings with the same severity as errors."),
    DefaultServiceTypeHealthPolicy: armServiceTypeHealthPolicySchema.optional(),
    MaxPercentUnhealthyDeployedApplications: z.number().int().min(0).max(100).optional(),
    ServiceTypeHealthPolicyMap: z.record(z.string(), armServiceTypeHealthPolicySchema).optional(),
  })
  .strict();

const armRollingUpgradeMonitoringPolicySchema = z
  .object({
    failureAction: z.enum(["Rollback", "Manual"]).optional(),
    healthCheckRetryTimeout: z.string().min(1).optional(),
    healthCheckStableDuration: z.string().min(1).optional(),
    healthCheckWaitDuration: z.string().min(1).optional(),
    upgradeDomainTimeout: z.string().min(1).optional(),
    upgradeTimeout: z.string().min(1).optional(),
  })
  .strict();

const applicationUpgradePolicySchema = z
  .object({
    applicationHealthPolicy: armApplicationHealthPolicySchema.optional(),
    forceRestart: z.boolean().optional(),
    rollingUpgradeMonitoringPolicy: armRollingUpgradeMonitoringPolicySchema.optional(),
    upgradeReplicaSetCheckTimeout: z.string().min(1).optional(),
  })
  .strict();

const applicationParameterListSchema = z
  .record(z.string(), z.string())
  .describe("Application parameters with overridden values.");

const applicationResourceUpdatePropertiesSchema = z
  .object({
    maximumNodes: z.number().int().min(0).optional(),
    metrics: z.array(applicationMetricDescriptionSchema).optional(),
    minimumNodes: z.number().int().min(0).optional(),
    parameters: applicationParameterListSchema.optional(),
    removeApplicationCapacity: z.boolean().optional(),
    typeVersion: z.string().min(1).optional(),
    upgradePolicy: applicationUpgradePolicySchema.optional(),
  })
  .strict();

const applicationResourcePropertiesSchema = applicationResourceUpdatePropertiesSchema.extend({
  provisioningState: z.string().optional().describe("Current provisioning state."),
  typeName: z.string().min(1).optional().describe("The application type name."),
});

const applicationResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: applicationResourcePropertiesSchema.optional(),
  })
  .strict();

const applicationResourceUpdateSchema = z
  .object({
    ...proxyResourceFields,
    properties: applicationResourceUpdatePropertiesSchema.optional(),
  })
  .strict();

const partitionSchemeSchema = z
  .object({
    PartitionScheme: z.enum(["Invalid", "Singleton", "UniformInt64Range", "Named"]),
    Count: z.number().int().optional(),
    Names: z.array(z.string()).optional(),
    LowKey: z.string().optional(),
    HighKey: z.string().optional(),
  })
  .strict();

const serviceLoadMetricDescriptionSchema = z
  .object({
    DefaultLoad: z.number().int().optional(),
    Name: z.string().min(1),
    PrimaryDefaultLoad: z.number().int().optional(),
    SecondaryDefaultLoad: z.number().int().optional(),
    Weight: z.enum(["Zero", "Low", "Medium", "High"]).optional(),
  })
  .strict();

const serviceCorrelationDescriptionSchema = z
  .object({
    Scheme: z.enum(["Invalid", "Affinity", "AlignedAffinity", "NonAlignedAffinity"]),
    ServiceName: z.string().min(1),
  })
  .strict();

const servicePlacementPolicyDescriptionSchema = z
  .object({
    Type: z.enum([
      "Invalid",
      "InvalidDomain",
      "RequiredDomain",
      "PreferredPrimaryDomain",
      "RequiredDomainDistribution",
      "NonPartiallyPlaceService",
    ]),
  })
  .strict();

const serviceResourcePropertiesBaseFields = {
  correlationScheme: z.array(serviceCorrelationDescriptionSchema).optional(),
  defaultMoveCost: z.enum(["Zero", "Low", "Medium", "High"]).optional(),
  placementConstraints: z.string().optional(),
  serviceLoadMetrics: z.array(serviceLoadMetricDescriptionSchema).optional(),
  servicePlacementPolicies: z.array(servicePlacementPolicyDescriptionSchema).optional(),
};

const serviceKindSchema = z.enum(["Invalid", "Stateless", "Stateful"]);

const serviceResourcePropertiesSchema = z
  .object({
    ...serviceResourcePropertiesBaseFields,
    partitionDescription: partitionSchemeSchema.optional(),
    provisioningState: z.string().optional(),
    serviceKind: serviceKindSchema,
    serviceTypeName: z.string().min(1).optional(),
    instanceCount: z.number().int().min(-1).optional().describe("The instance count for stateless services."),
  })
  .strict();

const serviceResourceUpdatePropertiesSchema = z
  .object({
    ...serviceResourcePropertiesBaseFields,
    serviceKind: serviceKindSchema,
  })
  .strict();

const serviceResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: serviceResourcePropertiesSchema.optional(),
  })
  .strict();

const serviceResourceUpdateSchema = z
  .object({
    ...proxyResourceFields,
    properties: serviceResourceUpdatePropertiesSchema.optional(),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The customer subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const clusterName = z.string().min(1).describe("The name of the cluster resource.");
const applicationTypeName = z.string().min(1).describe("The name of the application type name resource.");
const version = z.string().min(1).describe("The application type version.");
const applicationName = z.string().min(1).describe("The name of the application resource.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the service resource in the format of {applicationName}~{serviceName}.");

const clusterScope = { subscriptionId, resourceGroupName, clusterName };
const applicationTypeScope = { ...clusterScope, applicationTypeName };
const applicationTypeVersionScope = { ...applicationTypeScope, version };
const applicationScope = { ...clusterScope, applicationName };
const serviceScope = { ...applicationScope, serviceName };

export const OperationsListInput = z.object({}).strict();
export const ApplicationTypesListInput = z.object(clusterScope).strict();
export const ApplicationTypesGetInput = z.object(applicationTypeScope).strict();
export const ApplicationTypesDeleteInput = z.object(applicationTypeScope).strict();
export const ApplicationTypesCreateInput = z
  .object({
    ...applicationTypeScope,
    body: applicationTypeResourceSchema.describe("The application type name resource."),
  })
  .strict();
export const ApplicationTypeVersionsListInput = z.object(applicationTypeScope).strict();
export const ApplicationTypeVersionsGetInput = z.object(applicationTypeVersionScope).strict();
export const ApplicationTypeVersionsDeleteInput = z.object(applicationTypeVersionScope).strict();
export const ApplicationTypeVersionsCreateInput = z
  .object({
    ...applicationTypeVersionScope,
    body: applicationTypeVersionResourceSchema.describe("The application type version resource."),
  })
  .strict();
export const ApplicationsListInput = z.object(clusterScope).strict();
export const ApplicationsGetInput = z.object(applicationScope).strict();
export const ApplicationsDeleteInput = z.object(applicationScope).strict();
export const ApplicationsUpdateInput = z
  .object({
    ...applicationScope,
    body: applicationResourceUpdateSchema.describe("The application resource for patch operations."),
  })
  .strict();
export const ApplicationsCreateInput = z
  .object({ ...applicationScope, body: applicationResourceSchema.describe("The application resource.") })
  .strict();
export const ServicesListInput = z.object(applicationScope).strict();
export const ServicesGetInput = z.object(serviceScope).strict();
export const ServicesDeleteInput = z.object(serviceScope).strict();
export const ServicesUpdateInput = z
  .object({
    ...serviceScope,
    body: serviceResourceUpdateSchema.describe("The service resource for patch operations."),
  })
  .strict();
export const ServicesCreateInput = z
  .object({ ...serviceScope, body: serviceResourceSchema.describe("The service resource.") })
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

const CLUSTER_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ServiceFabricApplicationClient(options);
  return [
    {
      name: "servicefabric_operations_list",
      description: "Lists all available Service Fabric resource provider API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabric/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "servicefabric_application_types_list",
      description: "Gets all application type name resources created in the cluster.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applicationTypes`,
      operationId: "ApplicationTypes_List",
      inputSchema: ApplicationTypesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypesListInput.parse(input);
        return client.listApplicationTypes(parsed);
      },
    },
    {
      name: "servicefabric_application_types_get",
      description: "Gets a Service Fabric application type name resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}`,
      operationId: "ApplicationTypes_Get",
      inputSchema: ApplicationTypesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypesGetInput.parse(input);
        return client.getApplicationType(parsed);
      },
    },
    {
      name: "servicefabric_application_types_delete",
      description: "Deletes a Service Fabric application type name resource.",
      method: "DELETE",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}`,
      operationId: "ApplicationTypes_Delete",
      inputSchema: ApplicationTypesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypesDeleteInput.parse(input);
        await client.deleteApplicationType(parsed);
        return { deleted: true };
      },
    },
    {
      name: "servicefabric_application_types_create",
      description: "Creates or updates a Service Fabric application type name resource.",
      method: "PUT",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}`,
      operationId: "ApplicationTypes_Create",
      inputSchema: ApplicationTypesCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypesCreateInput.parse(input);
        return client.createApplicationType(parsed);
      },
    },
    {
      name: "servicefabric_application_type_versions_list",
      description: "Gets all application type version resources created in the application type name resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions`,
      operationId: "ApplicationTypeVersions_List",
      inputSchema: ApplicationTypeVersionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypeVersionsListInput.parse(input);
        return client.listApplicationTypeVersions(parsed);
      },
    },
    {
      name: "servicefabric_application_type_versions_get",
      description: "Gets a Service Fabric application type version resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}`,
      operationId: "ApplicationTypeVersions_Get",
      inputSchema: ApplicationTypeVersionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypeVersionsGetInput.parse(input);
        return client.getApplicationTypeVersion(parsed);
      },
    },
    {
      name: "servicefabric_application_type_versions_delete",
      description: "Deletes a Service Fabric application type version resource.",
      method: "DELETE",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}`,
      operationId: "ApplicationTypeVersions_Delete",
      inputSchema: ApplicationTypeVersionsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypeVersionsDeleteInput.parse(input);
        await client.deleteApplicationTypeVersion(parsed);
        return { deleted: true };
      },
    },
    {
      name: "servicefabric_application_type_versions_create",
      description: "Creates or updates a Service Fabric application type version resource.",
      method: "PUT",
      path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}`,
      operationId: "ApplicationTypeVersions_Create",
      inputSchema: ApplicationTypeVersionsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationTypeVersionsCreateInput.parse(input);
        return client.createApplicationTypeVersion(parsed);
      },
    },
    {
      name: "servicefabric_applications_list",
      description: "Gets all application resources created in the Service Fabric cluster resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applications`,
      operationId: "Applications_List",
      inputSchema: ApplicationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationsListInput.parse(input);
        return client.listApplications(parsed);
      },
    },
    {
      name: "servicefabric_applications_get",
      description: "Gets a Service Fabric application resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}`,
      operationId: "Applications_Get",
      inputSchema: ApplicationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationsGetInput.parse(input);
        return client.getApplication(parsed);
      },
    },
    {
      name: "servicefabric_applications_delete",
      description: "Deletes a Service Fabric application resource.",
      method: "DELETE",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}`,
      operationId: "Applications_Delete",
      inputSchema: ApplicationsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationsDeleteInput.parse(input);
        await client.deleteApplication(parsed);
        return { deleted: true };
      },
    },
    {
      name: "servicefabric_applications_update",
      description: "Updates a Service Fabric application resource.",
      method: "PATCH",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}`,
      operationId: "Applications_Update",
      inputSchema: ApplicationsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationsUpdateInput.parse(input);
        return client.updateApplication(parsed);
      },
    },
    {
      name: "servicefabric_applications_create",
      description: "Creates or updates a Service Fabric application resource.",
      method: "PUT",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}`,
      operationId: "Applications_Create",
      inputSchema: ApplicationsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ApplicationsCreateInput.parse(input);
        return client.createApplication(parsed);
      },
    },
    {
      name: "servicefabric_services_list",
      description: "Gets all service resources created in the Service Fabric application resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}/services`,
      operationId: "Services_List",
      inputSchema: ServicesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServicesListInput.parse(input);
        return client.listServices(parsed);
      },
    },
    {
      name: "servicefabric_services_get",
      description: "Gets a Service Fabric service resource.",
      method: "GET",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Get",
      inputSchema: ServicesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServicesGetInput.parse(input);
        return client.getService(parsed);
      },
    },
    {
      name: "servicefabric_services_delete",
      description: "Deletes a Service Fabric service resource.",
      method: "DELETE",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Delete",
      inputSchema: ServicesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServicesDeleteInput.parse(input);
        await client.deleteService(parsed);
        return { deleted: true };
      },
    },
    {
      name: "servicefabric_services_update",
      description: "Updates a Service Fabric service resource.",
      method: "PATCH",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Update",
      inputSchema: ServicesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServicesUpdateInput.parse(input);
        return client.updateService(parsed);
      },
    },
    {
      name: "servicefabric_services_create",
      description: "Creates or updates a Service Fabric service resource.",
      method: "PUT",
      path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Create",
      inputSchema: ServicesCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServicesCreateInput.parse(input);
        return client.createService(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
