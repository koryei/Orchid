import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationResource,
  type ApplicationResourceList,
  type ApplicationResourceUpdate,
  type ApplicationTypeResource,
  type ApplicationTypeResourceList,
  type ApplicationTypeVersionResource,
  type ApplicationTypeVersionResourceList,
  type ClientOptions,
  type OperationListResult,
  type ServiceResource,
  type ServiceResourceList,
  type ServiceResourceUpdate,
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

/** Semantic MCP server exposing every operation of the Service Fabric application API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const TYPES_BASE = `${CLUSTER_BASE}/applicationTypes`;
const TYPE_BASE = `${TYPES_BASE}/{applicationTypeName}`;
const VERSIONS_BASE = `${TYPE_BASE}/versions`;
const VERSION_BASE = `${VERSIONS_BASE}/{version}`;
const APPLICATIONS_BASE = `${CLUSTER_BASE}/applications`;
const APPLICATION_BASE = `${APPLICATIONS_BASE}/{applicationName}`;
const SERVICES_BASE = `${APPLICATION_BASE}/services`;
const SERVICE_BASE = `${SERVICES_BASE}/{serviceName}`;
const OPERATIONS_BASE = "/providers/Microsoft.ServiceFabric/operations";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The customer subscription identifier.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-03-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const clusterNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[-\w.]+$/)
  .describe("The name of the cluster resource.");

const applicationTypeNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the application type name resource.");

const versionSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The application type version.");

const applicationNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the application resource.");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the service resource in the format of {applicationName}~{serviceName}.");

const tagsSchema = z.record(z.string()).describe("Azure resource tags.");

const proxyResourceFields = {
  location: z.string().min(1).optional().describe("Azure resource location."),
  tags: tagsSchema.optional(),
};

const applicationTypeResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: z
      .object({
        provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
      })
      .strict()
      .optional(),
  })
  .strict();

const applicationTypeVersionResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: z
      .object({
        appPackageUrl: z.string().min(1).describe("The URL to the application package."),
        defaultParameterList: z.record(z.string()).optional().describe("Default parameter list of the package."),
        provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
      })
      .strict(),
  })
  .strict();

const applicationMetricSchema = z
  .object({
    maximumCapacity: z.number().int().optional().describe("The maximum node capacity for the application."),
    name: z.string().min(1).optional().describe("The name of the metric."),
    reservationCapacity: z.number().int().optional().describe("The node reservation capacity for the application."),
    totalApplicationCapacity: z.number().int().optional().describe("The total metric capacity for the application."),
  })
  .strict();

const serviceTypeHealthPolicySchema = z
  .object({
    maxPercentUnhealthyPartitionsPerService: z.number().int().min(0).max(100).optional(),
    maxPercentUnhealthyReplicasPerPartition: z.number().int().min(0).max(100).optional(),
    maxPercentUnhealthyServices: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const applicationHealthPolicySchema = z
  .object({
    considerWarningAsError: z.boolean().optional(),
    defaultServiceTypeHealthPolicy: serviceTypeHealthPolicySchema.optional(),
    maxPercentUnhealthyDeployedApplications: z.number().int().optional(),
    serviceTypeHealthPolicyMap: z.record(serviceTypeHealthPolicySchema).optional(),
  })
  .strict();

const rollingUpgradeMonitoringPolicySchema = z
  .object({
    failureAction: z.enum(["Rollback", "Manual"]).optional(),
    healthCheckRetryTimeout: z.string().optional(),
    healthCheckStableDuration: z.string().optional(),
    healthCheckWaitDuration: z.string().optional(),
    upgradeDomainTimeout: z.string().optional(),
    upgradeTimeout: z.string().optional(),
  })
  .strict();

const applicationUpgradePolicySchema = z
  .object({
    applicationHealthPolicy: applicationHealthPolicySchema.optional(),
    forceRestart: z.boolean().optional(),
    rollingUpgradeMonitoringPolicy: rollingUpgradeMonitoringPolicySchema.optional(),
    upgradeReplicaSetCheckTimeout: z.string().optional(),
  })
  .strict();

const applicationUpdatePropertiesSchema = z
  .object({
    maximumNodes: z.number().int().min(0).optional().describe("The maximum number of nodes for the application."),
    metrics: z.array(applicationMetricSchema).optional(),
    minimumNodes: z.number().int().min(0).optional().describe("The minimum number of nodes for the application."),
    parameters: z.record(z.string()).optional().describe("Application parameters with overridden values."),
    removeApplicationCapacity: z.boolean().optional(),
    typeVersion: z.string().optional().describe("The version of the application type."),
    upgradePolicy: applicationUpgradePolicySchema.optional(),
  })
  .strict();

const applicationResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: applicationUpdatePropertiesSchema
      .extend({
        provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
        typeName: z.string().optional().describe("The application type name."),
      })
      .strict()
      .optional(),
  })
  .strict();

const applicationResourceUpdateSchema = z
  .object({
    ...proxyResourceFields,
    properties: applicationUpdatePropertiesSchema.optional(),
  })
  .strict();

const partitionSchemeSchema = z
  .object({
    partitionScheme: z.enum(["Invalid", "Singleton", "UniformInt64Range", "Named"]),
  })
  .strict();

const loadMetricSchema = z
  .object({
    defaultLoad: z.number().int().optional(),
    name: z.string().min(1).describe("The name of the metric."),
    primaryDefaultLoad: z.number().int().optional(),
    secondaryDefaultLoad: z.number().int().optional(),
    weight: z.enum(["Zero", "Low", "Medium", "High"]).optional(),
  })
  .strict();

const correlationSchema = z
  .object({
    scheme: z.enum(["Invalid", "Affinity", "AlignedAffinity", "NonAlignedAffinity"]),
    serviceName: z.string().min(1).describe("The full name of the service with 'fabric:' URI scheme."),
  })
  .strict();

const placementPolicySchema = z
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

const servicePropertiesBaseFields = {
  correlationScheme: z.array(correlationSchema).optional(),
  defaultMoveCost: z.enum(["Zero", "Low", "Medium", "High"]).optional(),
  placementConstraints: z.string().optional().describe("The placement constraints as a boolean expression string."),
  serviceLoadMetrics: z.array(loadMetricSchema).optional(),
  servicePlacementPolicies: z.array(placementPolicySchema).optional(),
};

const serviceResourceSchema = z
  .object({
    ...proxyResourceFields,
    properties: z
      .object({
        ...servicePropertiesBaseFields,
        partitionDescription: partitionSchemeSchema.optional(),
        provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
        serviceKind: z.enum(["Invalid", "Stateless", "Stateful"]),
        servicePackageActivationMode: z.enum(["SharedProcess", "ExclusiveProcess"]).optional(),
        serviceTypeName: z.string().min(1).optional().describe("The name of the service type."),
      })
      .strict(),
  })
  .strict();

const serviceResourceUpdateSchema = z
  .object({
    ...proxyResourceFields,
    properties: z
      .object({
        ...servicePropertiesBaseFields,
        serviceKind: z.enum(["Invalid", "Stateless", "Stateful"]),
      })
      .strict(),
  })
  .strict();

const operationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationTypeSchema = clusterSchema
  .extend({
    applicationTypeName: applicationTypeNameSchema,
  })
  .strict();

const applicationTypeVersionSchema = applicationTypeSchema
  .extend({
    version: versionSchema,
  })
  .strict();

const applicationSchema = clusterSchema
  .extend({
    applicationName: applicationNameSchema,
  })
  .strict();

const serviceSchema = applicationSchema
  .extend({
    serviceName: serviceNameSchema,
  })
  .strict();

const createApplicationTypeSchema = applicationTypeSchema
  .extend({ body: applicationTypeResourceSchema })
  .strict();

const createApplicationTypeVersionSchema = applicationTypeVersionSchema
  .extend({ body: applicationTypeVersionResourceSchema })
  .strict();

const createApplicationSchema = applicationSchema.extend({ body: applicationResourceSchema }).strict();

const updateApplicationSchema = applicationSchema.extend({ body: applicationResourceUpdateSchema }).strict();

const createServiceSchema = serviceSchema.extend({ body: serviceResourceSchema }).strict();

const updateServiceSchema = serviceSchema.extend({ body: serviceResourceUpdateSchema }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Service Fabric resource provider API operations.",
      method: "GET",
      path: OPERATIONS_BASE,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_types_list",
      description: "Gets the list of application type name resources created in the specified cluster resource.",
      method: "GET",
      path: TYPES_BASE,
      operationId: "ApplicationTypes_List",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<ApplicationTypeResourceList> =>
          client.listApplicationTypes(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_types_get",
      description: "Gets a Service Fabric application type name resource.",
      method: "GET",
      path: TYPE_BASE,
      operationId: "ApplicationTypes_Get",
      inputSchema: applicationTypeSchema,
      handler: (input) =>
        run(applicationTypeSchema, input, async (parsed): Promise<ApplicationTypeResource> =>
          client.getApplicationType(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_types_create",
      description: "Creates or updates a Service Fabric application type name resource.",
      method: "PUT",
      path: TYPE_BASE,
      operationId: "ApplicationTypes_Create",
      inputSchema: createApplicationTypeSchema,
      handler: (input) =>
        run(createApplicationTypeSchema, input, async (parsed): Promise<ApplicationTypeResource> =>
          client.createApplicationType(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_types_delete",
      description: "Deletes a Service Fabric application type name resource (long running operation).",
      method: "DELETE",
      path: TYPE_BASE,
      operationId: "ApplicationTypes_Delete",
      inputSchema: applicationTypeSchema,
      handler: (input) =>
        run(applicationTypeSchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationType(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "application_type_versions_list",
      description: "Gets the list of application type version resources for the specified application type name.",
      method: "GET",
      path: VERSIONS_BASE,
      operationId: "ApplicationTypeVersions_List",
      inputSchema: applicationTypeSchema,
      handler: (input) =>
        run(applicationTypeSchema, input, async (parsed): Promise<ApplicationTypeVersionResourceList> =>
          client.listApplicationTypeVersions(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_type_versions_get",
      description: "Gets a Service Fabric application type version resource.",
      method: "GET",
      path: VERSION_BASE,
      operationId: "ApplicationTypeVersions_Get",
      inputSchema: applicationTypeVersionSchema,
      handler: (input) =>
        run(applicationTypeVersionSchema, input, async (parsed): Promise<ApplicationTypeVersionResource> =>
          client.getApplicationTypeVersion(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
              version: parsed.version,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_type_versions_create",
      description: "Creates or updates a Service Fabric application type version resource (long running operation).",
      method: "PUT",
      path: VERSION_BASE,
      operationId: "ApplicationTypeVersions_Create",
      inputSchema: createApplicationTypeVersionSchema,
      handler: (input) =>
        run(createApplicationTypeVersionSchema, input, async (parsed): Promise<ApplicationTypeVersionResource> =>
          client.createApplicationTypeVersion(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
              version: parsed.version,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_type_versions_delete",
      description: "Deletes a Service Fabric application type version resource (long running operation).",
      method: "DELETE",
      path: VERSION_BASE,
      operationId: "ApplicationTypeVersions_Delete",
      inputSchema: applicationTypeVersionSchema,
      handler: (input) =>
        run(applicationTypeVersionSchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationTypeVersion(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationTypeName: parsed.applicationTypeName,
              version: parsed.version,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "applications_list",
      description: "Gets the list of application resources created in the specified cluster resource.",
      method: "GET",
      path: APPLICATIONS_BASE,
      operationId: "Applications_List",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<ApplicationResourceList> =>
          client.listApplications(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "applications_get",
      description: "Gets a Service Fabric application resource.",
      method: "GET",
      path: APPLICATION_BASE,
      operationId: "Applications_Get",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<ApplicationResource> =>
          client.getApplication(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "applications_create",
      description: "Creates or updates a Service Fabric application resource (long running operation).",
      method: "PUT",
      path: APPLICATION_BASE,
      operationId: "Applications_Create",
      inputSchema: createApplicationSchema,
      handler: (input) =>
        run(createApplicationSchema, input, async (parsed): Promise<ApplicationResource> =>
          client.createApplication(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "applications_update",
      description: "Updates a Service Fabric application resource (long running operation).",
      method: "PATCH",
      path: APPLICATION_BASE,
      operationId: "Applications_Update",
      inputSchema: updateApplicationSchema,
      handler: (input) =>
        run(updateApplicationSchema, input, async (parsed): Promise<ApplicationResource> => {
          const body: ApplicationResourceUpdate = parsed.body;
          return client.updateApplication(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "applications_delete",
      description: "Deletes a Service Fabric application resource (long running operation).",
      method: "DELETE",
      path: APPLICATION_BASE,
      operationId: "Applications_Delete",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<null> => {
          await client.deleteApplication(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "services_list",
      description: "Gets the list of service resources created in the specified application resource.",
      method: "GET",
      path: SERVICES_BASE,
      operationId: "Services_List",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<ServiceResourceList> =>
          client.listServices(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_get",
      description: "Gets a Service Fabric service resource.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "Services_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ServiceResource> =>
          client.getService(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_create",
      description: "Creates or updates a Service Fabric service resource (long running operation).",
      method: "PUT",
      path: SERVICE_BASE,
      operationId: "Services_Create",
      inputSchema: createServiceSchema,
      handler: (input) =>
        run(createServiceSchema, input, async (parsed): Promise<ServiceResource> =>
          client.createService(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_update",
      description: "Updates a Service Fabric service resource (long running operation).",
      method: "PATCH",
      path: SERVICE_BASE,
      operationId: "Services_Update",
      inputSchema: updateServiceSchema,
      handler: (input) =>
        run(updateServiceSchema, input, async (parsed): Promise<ServiceResource> => {
          const body: ServiceResourceUpdate = parsed.body;
          return client.updateService(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
              serviceName: parsed.serviceName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "services_delete",
      description: "Deletes a Service Fabric service resource (long running operation).",
      method: "DELETE",
      path: SERVICE_BASE,
      operationId: "Services_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<null> => {
          await client.deleteService(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              applicationName: parsed.applicationName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          );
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
