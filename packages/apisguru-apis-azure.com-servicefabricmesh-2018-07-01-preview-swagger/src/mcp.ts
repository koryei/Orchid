import { z } from "zod";
import {
  ApiError,
  ServiceFabricMeshClient,
  type ApplicationResourceDescription,
  type ApplicationResourceDescriptionList,
  type ContainerLogs,
  type NetworkResourceDescription,
  type NetworkResourceDescriptionList,
  type OperationListResult,
  type ServiceList,
  type ServiceReplicaList,
  type VolumeResourceDescription,
  type VolumeResourceDescriptionList,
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

/** Semantic MCP server exposing every operation of the Service Fabric Mesh API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The customer subscription identifier.");
const resourceGroupNameSchema = z.string().min(1).describe("Azure resource group name.");
const applicationNameSchema = z.string().min(1).describe("The identity of the application.");
const serviceNameSchema = z.string().min(1).describe("The identity of the service.");
const replicaNameSchema = z.string().min(1).describe("The identity of the service replica.");
const codePackageNameSchema = z.string().min(1).describe("The name of the code package.");
const networkNameSchema = z.string().min(1).describe("The identity of the network.");
const volumeNameSchema = z.string().min(1).describe("The identity of the volume.");
const tailSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Number of lines to show from the end of the logs. Default is 100.");

const meshResourceSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified identifier for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The resource type."),
    location: z.string().describe("The geo-location where the resource lives."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z.record(z.unknown()).describe("Resource specific properties."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const applicationKeySchema = resourceGroupSchema
  .extend({ applicationName: applicationNameSchema })
  .strict();

const applicationBodySchema = applicationKeySchema
  .extend({ body: meshResourceSchema.describe("Description for creating an application resource.") })
  .strict();

const serviceKeySchema = applicationKeySchema.extend({ serviceName: serviceNameSchema }).strict();

const replicaKeySchema = serviceKeySchema.extend({ replicaName: replicaNameSchema }).strict();

const containerLogSchema = replicaKeySchema
  .extend({ codePackageName: codePackageNameSchema, tail: tailSchema })
  .strict();

const networkKeySchema = resourceGroupSchema.extend({ networkName: networkNameSchema }).strict();

const networkBodySchema = networkKeySchema
  .extend({ body: meshResourceSchema.describe("Description for creating a network resource.") })
  .strict();

const volumeKeySchema = resourceGroupSchema.extend({ volumeName: volumeNameSchema }).strict();

const volumeBodySchema = volumeKeySchema
  .extend({ body: meshResourceSchema.describe("Description for creating a volume resource.") })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceFabricMeshClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabricMesh/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "application_list_by_subscription",
      description: "Gets all the application resources in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications",
      operationId: "Application_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationResourceDescriptionList> =>
            client.listApplicationsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "network_list_by_subscription",
      description: "Gets all the network resources in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks",
      operationId: "Network_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<NetworkResourceDescriptionList> =>
            client.listNetworksBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "volume_list_by_subscription",
      description: "Gets all the volume resources in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes",
      operationId: "Volume_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<VolumeResourceDescriptionList> =>
            client.listVolumesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "application_list_by_resource_group",
      description: "Gets all the application resources in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications",
      operationId: "Application_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationResourceDescriptionList> =>
            client.listApplicationsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "application_delete",
      description: "Deletes the application resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      operationId: "Application_Delete",
      inputSchema: applicationKeySchema,
      handler: (input) =>
        run(applicationKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteApplication(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationName);
          return null;
        }),
    },
    {
      name: "application_get",
      description: "Gets the application resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      operationId: "Application_Get",
      inputSchema: applicationKeySchema,
      handler: (input) =>
        run(
          applicationKeySchema,
          input,
          async (parsed): Promise<ApplicationResourceDescription> =>
            client.getApplication(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationName)
        ),
    },
    {
      name: "application_create",
      description: "Creates or updates an application resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      operationId: "Application_Create",
      inputSchema: applicationBodySchema,
      handler: (input) =>
        run(
          applicationBodySchema,
          input,
          async (parsed): Promise<ApplicationResourceDescription> =>
            client.createApplication(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.body
            )
        ),
    },
    {
      name: "service_list_by_application_name",
      description: "Gets services of a given application.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services",
      operationId: "Service_ListByApplicationName",
      inputSchema: applicationKeySchema,
      handler: (input) =>
        run(
          applicationKeySchema,
          input,
          async (parsed): Promise<ServiceList> =>
            client.listServices(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationName)
        ),
    },
    {
      name: "service_get",
      description: "Gets the properties of the service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}",
      operationId: "Service_Get",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed) =>
            client.getService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.serviceName
            )
        ),
    },
    {
      name: "replica_list_by_service_name",
      description: "Gets replicas of a given service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas",
      operationId: "Replica_ListByServiceName",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<ServiceReplicaList> =>
            client.listReplicas(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.serviceName
            )
        ),
    },
    {
      name: "replica_get",
      description: "Gets a specific replica of a given service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}",
      operationId: "Replica_Get",
      inputSchema: replicaKeySchema,
      handler: (input) =>
        run(
          replicaKeySchema,
          input,
          async (parsed) =>
            client.getReplica(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.serviceName,
              parsed.replicaName
            )
        ),
    },
    {
      name: "code_package_get_container_log",
      description: "Gets the logs for the container.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs",
      operationId: "CodePackage_GetContainerLog",
      inputSchema: containerLogSchema,
      handler: (input) =>
        run(
          containerLogSchema,
          input,
          async (parsed): Promise<ContainerLogs> =>
            client.getContainerLog(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.serviceName,
              parsed.replicaName,
              parsed.codePackageName,
              { tail: parsed.tail }
            )
        ),
    },
    {
      name: "network_list_by_resource_group",
      description: "Gets all the network resources in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks",
      operationId: "Network_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<NetworkResourceDescriptionList> =>
            client.listNetworksByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_delete",
      description: "Deletes the network resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      operationId: "Network_Delete",
      inputSchema: networkKeySchema,
      handler: (input) =>
        run(networkKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteNetwork(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkName);
          return null;
        }),
    },
    {
      name: "network_get",
      description: "Gets the network resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      operationId: "Network_Get",
      inputSchema: networkKeySchema,
      handler: (input) =>
        run(
          networkKeySchema,
          input,
          async (parsed): Promise<NetworkResourceDescription> =>
            client.getNetwork(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkName)
        ),
    },
    {
      name: "network_create",
      description: "Creates or updates a network resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      operationId: "Network_Create",
      inputSchema: networkBodySchema,
      handler: (input) =>
        run(
          networkBodySchema,
          input,
          async (parsed): Promise<NetworkResourceDescription> =>
            client.createNetwork(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkName, parsed.body)
        ),
    },
    {
      name: "volume_list_by_resource_group",
      description: "Gets all the volume resources in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes",
      operationId: "Volume_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<VolumeResourceDescriptionList> =>
            client.listVolumesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "volume_delete",
      description: "Deletes the volume resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      operationId: "Volume_Delete",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteVolume(parsed.subscriptionId, parsed.resourceGroupName, parsed.volumeName);
          return null;
        }),
    },
    {
      name: "volume_get",
      description: "Gets the volume resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      operationId: "Volume_Get",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(
          volumeKeySchema,
          input,
          async (parsed): Promise<VolumeResourceDescription> =>
            client.getVolume(parsed.subscriptionId, parsed.resourceGroupName, parsed.volumeName)
        ),
    },
    {
      name: "volume_create",
      description: "Creates or updates a volume resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      operationId: "Volume_Create",
      inputSchema: volumeBodySchema,
      handler: (input) =>
        run(
          volumeBodySchema,
          input,
          async (parsed): Promise<VolumeResourceDescription> =>
            client.createVolume(parsed.subscriptionId, parsed.resourceGroupName, parsed.volumeName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceFabricMeshClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceFabricMeshClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceFabricMeshClient());
