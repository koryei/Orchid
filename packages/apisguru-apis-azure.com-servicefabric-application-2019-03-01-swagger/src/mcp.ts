import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationResource,
  type ApplicationResourceUpdate,
  type ApplicationTypeResource,
  type ApplicationTypeVersionResource,
  type ClientOptions,
  type ClusterScope,
  type ServiceResource,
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

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-application-2019-03-01-swagger";
const SERVER_VERSION = "2019-03-01";

const CLUSTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Subscription id; defaults to the client subscription"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  clusterName: z.string().min(1).describe("Service Fabric cluster resource name"),
};

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe('API version query value; defaults to "2019-03-01"');

const proxyResourceShape = {
  etag: z.string().optional().describe("Azure resource etag (read only)"),
  id: z.string().optional().describe("Azure resource identifier (read only)"),
  location: z.string().optional().describe("Azure resource location"),
  name: z.string().optional().describe("Azure resource name (read only)"),
  tags: z.record(z.string(), z.string()).optional().describe("Azure resource tags"),
  type: z.string().optional().describe("Azure resource type (read only)"),
};

const applicationTypeResourceSchema = z
  .object({
    ...proxyResourceShape,
    properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
  })
  .strict();

const applicationTypeVersionResourceSchema = z
  .object({
    ...proxyResourceShape,
    properties: z
      .object({
        appPackageUrl: z.string().min(1).describe("The URL to the application package"),
        defaultParameterList: z.record(z.string(), z.string()).optional(),
        provisioningState: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const metricSchema = z
  .object({
    name: z.string().optional(),
    maximumCapacity: z.number().optional(),
    reservationCapacity: z.number().optional(),
    totalApplicationCapacity: z.number().optional(),
  })
  .strict();

const applicationResourceSchema = z
  .object({
    ...proxyResourceShape,
    properties: z
      .object({
        typeName: z.string().optional(),
        typeVersion: z.string().optional(),
        parameters: z.record(z.string(), z.string()).optional(),
        maximumNodes: z.number().int().nonnegative().optional(),
        minimumNodes: z.number().int().nonnegative().optional(),
        removeApplicationCapacity: z.boolean().optional(),
        metrics: z.array(metricSchema).optional(),
        upgradePolicy: z.record(z.string(), z.unknown()).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const loadMetricSchema = z
  .object({
    name: z.string().min(1),
    weight: z.enum(["Zero", "Low", "Medium", "High"]).optional(),
    defaultLoad: z.number().int().optional(),
    primaryDefaultLoad: z.number().int().optional(),
    secondaryDefaultLoad: z.number().int().optional(),
  })
  .strict();

const partitionSchema = z
  .object({
    partitionScheme: z.enum(["Invalid", "Singleton", "UniformInt64Range", "Named"]).optional(),
    Count: z.number().int().optional(),
    Names: z.array(z.string()).optional(),
    LowKey: z.string().optional(),
    HighKey: z.string().optional(),
  })
  .strict();

const serviceResourceSchema = z
  .object({
    ...proxyResourceShape,
    properties: z
      .object({
        serviceKind: z.enum(["Invalid", "Stateless", "Stateful"]).optional(),
        serviceTypeName: z.string().optional(),
        instanceCount: z.number().int().min(-1).optional(),
        partitionDescription: partitionSchema.optional(),
        placementConstraints: z.string().optional(),
        defaultMoveCost: z.enum(["Zero", "Low", "Medium", "High"]).optional(),
        serviceLoadMetrics: z.array(loadMetricSchema).optional(),
        servicePackageActivationMode: z.enum(["SharedProcess", "ExclusiveProcess"]).optional(),
        minReplicaSetSize: z.number().int().min(1).optional(),
        targetReplicaSetSize: z.number().int().min(1).optional(),
        hasPersistedState: z.boolean().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationsSchema = z.object({ apiVersion: apiVersionField }).strict();

const scopeOnly = z.object({ ...scopeShape, apiVersion: apiVersionField }).strict();

const applicationTypeNameSchema = z
  .object({
    ...scopeShape,
    applicationTypeName: z.string().min(1).describe("The name of the application type name resource"),
    apiVersion: apiVersionField,
  })
  .strict();

const applicationTypeVersionSchema = z
  .object({
    ...scopeShape,
    applicationTypeName: z.string().min(1).describe("The name of the application type name resource"),
    version: z.string().min(1).describe("The application type version"),
    apiVersion: apiVersionField,
  })
  .strict();

const applicationNameSchema = z
  .object({
    ...scopeShape,
    applicationName: z.string().min(1).describe("The name of the application resource"),
    apiVersion: apiVersionField,
  })
  .strict();

const serviceNameSchema = z
  .object({
    ...scopeShape,
    applicationName: z.string().min(1).describe("The name of the application resource"),
    serviceName: z.string().min(1).describe("The service resource name ({applicationName}~{serviceName})"),
    apiVersion: apiVersionField,
  })
  .strict();

const applicationTypeBodySchema = applicationTypeNameSchema.extend({ body: applicationTypeResourceSchema });
const applicationTypeVersionBodySchema = applicationTypeVersionSchema.extend({
  body: applicationTypeVersionResourceSchema,
});
const applicationBodySchema = applicationNameSchema.extend({ body: applicationResourceSchema });
const serviceBodySchema = serviceNameSchema.extend({ body: serviceResourceSchema });

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

function scopeOf(input: {
  subscriptionId?: string;
  resourceGroupName: string;
  clusterName: string;
}): ClusterScope {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    clusterName: input.clusterName,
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
      description: "Lists all available Service Fabric resource provider API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabric/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed) => client.operationsList({ apiVersion: parsed.apiVersion })),
    },
    {
      name: "application_types_list",
      description: "Gets all application type name resources in the Service Fabric cluster resource.",
      method: "GET",
      path: `${CLUSTERS}/applicationTypes`,
      operationId: "ApplicationTypes_List",
      inputSchema: scopeOnly,
      handler: (input) =>
        run(scopeOnly, input, async (parsed) =>
          client.applicationTypesList(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_types_get",
      description: "Gets a Service Fabric application type name resource.",
      method: "GET",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}`,
      operationId: "ApplicationTypes_Get",
      inputSchema: applicationTypeNameSchema,
      handler: (input) =>
        run(applicationTypeNameSchema, input, async (parsed) =>
          client.applicationTypesGet(scopeOf(parsed), parsed.applicationTypeName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_types_create_or_update",
      description: "Creates or updates a Service Fabric application type name resource.",
      method: "PUT",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}`,
      operationId: "ApplicationTypes_CreateOrUpdate",
      inputSchema: applicationTypeBodySchema,
      handler: (input) =>
        run(applicationTypeBodySchema, input, async (parsed) =>
          client.applicationTypesCreateOrUpdate(
            scopeOf(parsed),
            parsed.applicationTypeName,
            parsed.body as ApplicationTypeResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_types_delete",
      description: "Deletes a Service Fabric application type name resource.",
      method: "DELETE",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}`,
      operationId: "ApplicationTypes_Delete",
      inputSchema: applicationTypeNameSchema,
      handler: (input) =>
        run(applicationTypeNameSchema, input, async (parsed) => {
          await client.applicationTypesDelete(scopeOf(parsed), parsed.applicationTypeName, {
            apiVersion: parsed.apiVersion,
          });
          return { deleted: parsed.applicationTypeName };
        }),
    },
    {
      name: "application_type_versions_list",
      description: "Gets all application type version resources for an application type name resource.",
      method: "GET",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions`,
      operationId: "ApplicationTypeVersions_List",
      inputSchema: applicationTypeNameSchema,
      handler: (input) =>
        run(applicationTypeNameSchema, input, async (parsed) =>
          client.applicationTypeVersionsList(scopeOf(parsed), parsed.applicationTypeName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_type_versions_get",
      description: "Gets a Service Fabric application type version resource.",
      method: "GET",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
      operationId: "ApplicationTypeVersions_Get",
      inputSchema: applicationTypeVersionSchema,
      handler: (input) =>
        run(applicationTypeVersionSchema, input, async (parsed) =>
          client.applicationTypeVersionsGet(scopeOf(parsed), parsed.applicationTypeName, parsed.version, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_type_versions_create_or_update",
      description: "Creates or updates a Service Fabric application type version resource.",
      method: "PUT",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
      operationId: "ApplicationTypeVersions_CreateOrUpdate",
      inputSchema: applicationTypeVersionBodySchema,
      handler: (input) =>
        run(applicationTypeVersionBodySchema, input, async (parsed) =>
          client.applicationTypeVersionsCreateOrUpdate(
            scopeOf(parsed),
            parsed.applicationTypeName,
            parsed.version,
            parsed.body as ApplicationTypeVersionResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_type_versions_delete",
      description: "Deletes a Service Fabric application type version resource.",
      method: "DELETE",
      path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
      operationId: "ApplicationTypeVersions_Delete",
      inputSchema: applicationTypeVersionSchema,
      handler: (input) =>
        run(applicationTypeVersionSchema, input, async (parsed) => {
          await client.applicationTypeVersionsDelete(scopeOf(parsed), parsed.applicationTypeName, parsed.version, {
            apiVersion: parsed.apiVersion,
          });
          return { deleted: `${parsed.applicationTypeName}/${parsed.version}` };
        }),
    },
    {
      name: "applications_list",
      description: "Gets all application resources in the Service Fabric cluster resource.",
      method: "GET",
      path: `${CLUSTERS}/applications`,
      operationId: "Applications_List",
      inputSchema: scopeOnly,
      handler: (input) =>
        run(scopeOnly, input, async (parsed) =>
          client.applicationsList(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "applications_get",
      description: "Gets a Service Fabric application resource.",
      method: "GET",
      path: `${CLUSTERS}/applications/{applicationName}`,
      operationId: "Applications_Get",
      inputSchema: applicationNameSchema,
      handler: (input) =>
        run(applicationNameSchema, input, async (parsed) =>
          client.applicationsGet(scopeOf(parsed), parsed.applicationName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "applications_create_or_update",
      description: "Creates or updates a Service Fabric application resource.",
      method: "PUT",
      path: `${CLUSTERS}/applications/{applicationName}`,
      operationId: "Applications_CreateOrUpdate",
      inputSchema: applicationBodySchema,
      handler: (input) =>
        run(applicationBodySchema, input, async (parsed) =>
          client.applicationsCreateOrUpdate(
            scopeOf(parsed),
            parsed.applicationName,
            parsed.body as ApplicationResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "applications_update",
      description: "Updates a Service Fabric application resource.",
      method: "PATCH",
      path: `${CLUSTERS}/applications/{applicationName}`,
      operationId: "Applications_Update",
      inputSchema: applicationBodySchema,
      handler: (input) =>
        run(applicationBodySchema, input, async (parsed) =>
          client.applicationsUpdate(
            scopeOf(parsed),
            parsed.applicationName,
            parsed.body as ApplicationResourceUpdate,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "applications_delete",
      description: "Deletes a Service Fabric application resource.",
      method: "DELETE",
      path: `${CLUSTERS}/applications/{applicationName}`,
      operationId: "Applications_Delete",
      inputSchema: applicationNameSchema,
      handler: (input) =>
        run(applicationNameSchema, input, async (parsed) => {
          await client.applicationsDelete(scopeOf(parsed), parsed.applicationName, {
            apiVersion: parsed.apiVersion,
          });
          return { deleted: parsed.applicationName };
        }),
    },
    {
      name: "services_list",
      description: "Gets all service resources in the Service Fabric application resource.",
      method: "GET",
      path: `${CLUSTERS}/applications/{applicationName}/services`,
      operationId: "Services_List",
      inputSchema: applicationNameSchema,
      handler: (input) =>
        run(applicationNameSchema, input, async (parsed) =>
          client.servicesList(scopeOf(parsed), parsed.applicationName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "services_get",
      description: "Gets a Service Fabric service resource.",
      method: "GET",
      path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Get",
      inputSchema: serviceNameSchema,
      handler: (input) =>
        run(serviceNameSchema, input, async (parsed) =>
          client.servicesGet(scopeOf(parsed), parsed.applicationName, parsed.serviceName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "services_create_or_update",
      description: "Creates or updates a Service Fabric service resource.",
      method: "PUT",
      path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.servicesCreateOrUpdate(
            scopeOf(parsed),
            parsed.applicationName,
            parsed.serviceName,
            parsed.body as ServiceResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_update",
      description: "Updates a Service Fabric service resource.",
      method: "PATCH",
      path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Update",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.servicesUpdate(
            scopeOf(parsed),
            parsed.applicationName,
            parsed.serviceName,
            parsed.body as ServiceResourceUpdate,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_delete",
      description: "Deletes a Service Fabric service resource.",
      method: "DELETE",
      path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      operationId: "Services_Delete",
      inputSchema: serviceNameSchema,
      handler: (input) =>
        run(serviceNameSchema, input, async (parsed) => {
          await client.servicesDelete(scopeOf(parsed), parsed.applicationName, parsed.serviceName, {
            apiVersion: parsed.apiVersion,
          });
          return { deleted: `${parsed.applicationName}/${parsed.serviceName}` };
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
