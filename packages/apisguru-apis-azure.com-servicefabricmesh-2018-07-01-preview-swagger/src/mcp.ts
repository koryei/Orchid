import { z } from "zod";
import { ApiError, SDK_ENDPOINTS, ServiceFabricMeshClient, type MeshResource } from "./client";
import { MAX_TEXT_LENGTH, isSafePayload, redactSecrets } from "./security";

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

const FORBIDDEN_SEGMENT = /[%\\/\u0000-\u001f\u007f]/;

function pathParam(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_TEXT_LENGTH)
    .refine((value) => !FORBIDDEN_SEGMENT.test(value) && !value.includes(".."), {
      message: "Unsafe path parameter",
    })
    .describe(description);
}

const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: pathParam("The customer subscription identifier."),
  resourceGroupName: pathParam("Azure resource group name."),
  applicationName: pathParam("The identity of the application."),
  serviceName: pathParam("The identity of the service."),
  replicaName: pathParam("The identity of the service replica."),
  codePackageName: pathParam("The name of the code package."),
  networkName: pathParam("The identity of the network."),
  volumeName: pathParam("The identity of the volume."),
};

const tailSchema = z
  .number()
  .int()
  .nonnegative()
  .max(1_000_000)
  .optional()
  .describe("Number of lines to show from the end of the logs. Default is 100.");

const meshResourceSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Fully qualified identifier for the resource."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("The name of the resource."),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("The resource type."),
    location: z.string().max(MAX_TEXT_LENGTH).describe("The geo-location where the resource lives."),
    tags: z.record(z.string().max(MAX_TEXT_LENGTH)).optional().describe("Resource tags."),
    properties: z.record(z.unknown()).describe("Resource specific properties."),
  })
  .strict()
  .refine(isSafePayload, { message: "Unsafe payload" });

function keySchema(template: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const key = (match[1] ?? "").trim();
    shape[key] = PARAM_SCHEMAS[key] ?? pathParam("Path parameter.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function param(parsed: Record<string, unknown>, key: string): string {
  const value = parsed[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return value;
}

interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly extra?: z.ZodRawShape;
  readonly execute: (client: ServiceFabricMeshClient, parsed: Record<string, unknown>) => Promise<unknown>;
}

/** Operation templates indexed by OpenAPI `operationId`. */
const TEMPLATE: Readonly<Record<string, { method: string; path: string }>> = Object.fromEntries(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, { method: entry.method, path: entry.path }])
);

function endpoint(operationId: string): { method: string; path: string } {
  const found = TEMPLATE[operationId];
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

function body(parsed: Record<string, unknown>): MeshResource {
  return parsed["body"] as MeshResource;
}

const ROWS: readonly ToolRow[] = [
  {
    name: "operations_list",
    description: "Lists all of the available operations.",
    operationId: "Operations_List",
    execute: (client) => client.listOperations(),
  },
  {
    name: "application_list_by_subscription",
    description: "Gets all the application resources in a given subscription.",
    operationId: "Application_ListBySubscription",
    execute: (client, parsed) => client.listApplicationsBySubscription(param(parsed, "subscriptionId")),
  },
  {
    name: "network_list_by_subscription",
    description: "Gets all the network resources in a given subscription.",
    operationId: "Network_ListBySubscription",
    execute: (client, parsed) => client.listNetworksBySubscription(param(parsed, "subscriptionId")),
  },
  {
    name: "volume_list_by_subscription",
    description: "Gets all the volume resources in a given subscription.",
    operationId: "Volume_ListBySubscription",
    execute: (client, parsed) => client.listVolumesBySubscription(param(parsed, "subscriptionId")),
  },
  {
    name: "application_list_by_resource_group",
    description: "Gets all the application resources in a given resource group.",
    operationId: "Application_ListByResourceGroup",
    execute: (client, parsed) =>
      client.listApplicationsByResourceGroup(param(parsed, "subscriptionId"), param(parsed, "resourceGroupName")),
  },
  {
    name: "application_delete",
    description: "Deletes the application resource.",
    operationId: "Application_Delete",
    execute: async (client, parsed) => {
      await client.deleteApplication(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName")
      );
      return null;
    },
  },
  {
    name: "application_get",
    description: "Gets the application resource.",
    operationId: "Application_Get",
    execute: (client, parsed) =>
      client.getApplication(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName")
      ),
  },
  {
    name: "application_create",
    description: "Creates or updates an application resource.",
    operationId: "Application_Create",
    extra: { body: meshResourceSchema.describe("Description for creating an application resource.") },
    execute: (client, parsed) =>
      client.createApplication(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName"),
        body(parsed)
      ),
  },
  {
    name: "service_list_by_application_name",
    description: "Gets services of a given application.",
    operationId: "Service_ListByApplicationName",
    execute: (client, parsed) =>
      client.listServices(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName")
      ),
  },
  {
    name: "service_get",
    description: "Gets the properties of the service.",
    operationId: "Service_Get",
    execute: (client, parsed) =>
      client.getService(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName"),
        param(parsed, "serviceName")
      ),
  },
  {
    name: "replica_list_by_service_name",
    description: "Gets replicas of a given service.",
    operationId: "Replica_ListByServiceName",
    execute: (client, parsed) =>
      client.listReplicas(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName"),
        param(parsed, "serviceName")
      ),
  },
  {
    name: "replica_get",
    description: "Gets a specific replica of a given service.",
    operationId: "Replica_Get",
    execute: (client, parsed) =>
      client.getReplica(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName"),
        param(parsed, "serviceName"),
        param(parsed, "replicaName")
      ),
  },
  {
    name: "code_package_get_container_log",
    description: "Gets the logs for the container.",
    operationId: "CodePackage_GetContainerLog",
    extra: { tail: tailSchema },
    execute: (client, parsed) =>
      client.getContainerLog(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "applicationName"),
        param(parsed, "serviceName"),
        param(parsed, "replicaName"),
        param(parsed, "codePackageName"),
        { tail: typeof parsed["tail"] === "number" ? parsed["tail"] : undefined }
      ),
  },
  {
    name: "network_list_by_resource_group",
    description: "Gets all the network resources in a given resource group.",
    operationId: "Network_ListByResourceGroup",
    execute: (client, parsed) =>
      client.listNetworksByResourceGroup(param(parsed, "subscriptionId"), param(parsed, "resourceGroupName")),
  },
  {
    name: "network_delete",
    description: "Deletes the network resource.",
    operationId: "Network_Delete",
    execute: async (client, parsed) => {
      await client.deleteNetwork(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "networkName")
      );
      return null;
    },
  },
  {
    name: "network_get",
    description: "Gets the network resource.",
    operationId: "Network_Get",
    execute: (client, parsed) =>
      client.getNetwork(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "networkName")
      ),
  },
  {
    name: "network_create",
    description: "Creates or updates a network resource.",
    operationId: "Network_Create",
    extra: { body: meshResourceSchema.describe("Description for creating a network resource.") },
    execute: (client, parsed) =>
      client.createNetwork(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "networkName"),
        body(parsed)
      ),
  },
  {
    name: "volume_list_by_resource_group",
    description: "Gets all the volume resources in a given resource group.",
    operationId: "Volume_ListByResourceGroup",
    execute: (client, parsed) =>
      client.listVolumesByResourceGroup(param(parsed, "subscriptionId"), param(parsed, "resourceGroupName")),
  },
  {
    name: "volume_delete",
    description: "Deletes the volume resource.",
    operationId: "Volume_Delete",
    execute: async (client, parsed) => {
      await client.deleteVolume(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "volumeName")
      );
      return null;
    },
  },
  {
    name: "volume_get",
    description: "Gets the volume resource.",
    operationId: "Volume_Get",
    execute: (client, parsed) =>
      client.getVolume(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "volumeName")
      ),
  },
  {
    name: "volume_create",
    description: "Creates or updates a volume resource.",
    operationId: "Volume_Create",
    extra: { body: meshResourceSchema.describe("Description for creating a volume resource.") },
    execute: (client, parsed) =>
      client.createVolume(
        param(parsed, "subscriptionId"),
        param(parsed, "resourceGroupName"),
        param(parsed, "volumeName"),
        body(parsed)
      ),
  },
];

function buildTool(client: ServiceFabricMeshClient, row: ToolRow): McpTool {
  const ep = endpoint(row.operationId);
  const base = keySchema(ep.path);
  const schema: z.ZodTypeAny =
    row.extra === undefined ? base : z.object({ ...base.shape, ...row.extra }).strict();
  return {
    name: row.name,
    description: row.description,
    method: ep.method,
    path: ep.path,
    operationId: row.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        if (!isSafePayload(parsed)) {
          throw new Error("Unsafe payload");
        }
        return row.execute(client, parsed);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceFabricMeshClient): readonly McpTool[] {
  return ROWS.map((row) => buildTool(client, row));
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
