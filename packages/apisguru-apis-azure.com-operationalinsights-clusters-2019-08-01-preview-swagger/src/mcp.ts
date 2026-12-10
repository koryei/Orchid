import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Cluster,
  type ClusterListResult,
  type ClusterPatch,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Log Analytics Clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-operationalinsights-clusters-2019-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const RG_BASE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters";
const CLUSTER_BASE = `${RG_BASE}/{clusterName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to get. The name is case insensitive.");

const clusterNameSchema = z
  .string()
  .min(4)
  .max(63)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]+[A-Za-z0-9]$/)
  .describe("Name of the Log Analytics Cluster.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-08-01-preview).");

const identitySchema = z
  .object({
    principalId: z.string().optional().describe("The principal ID of resource identity."),
    tenantId: z.string().optional().describe("The tenant ID of resource."),
    type: z.enum(["SystemAssigned", "None"]).describe("The identity type."),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    clusterId: z.string().optional().describe("The ID associated with the cluster."),
    encryptionKeyUri: z
      .string()
      .optional()
      .describe("The Key Vault key or certificate path associated with the Log Analytics cluster."),
    nextLink: z.string().optional().describe("The link used to get the next page of recommendations."),
    provisioningState: z
      .enum(["Creating", "Succeeded", "Failed", "Canceled", "Deleting", "ProvisioningAccount"])
      .optional()
      .describe("The provisioning state of the cluster."),
  })
  .strict();

const clusterPatchPropertiesSchema = z
  .object({
    encryptionKeyUri: z
      .string()
      .optional()
      .describe("The Key Vault key or certificate path associated with the Log Analytics cluster."),
  })
  .strict();

const clusterSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    identity: identitySchema.optional().describe("Identity for the resource."),
    properties: clusterPropertiesSchema.optional().describe("Cluster properties."),
  })
  .strict();

const clusterPatchSchema = z
  .object({
    properties: clusterPatchPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: clusterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterWithPatchBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: clusterPatchSchema,
    apiVersion: apiVersionSchema,
  })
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
      name: "clusters_list",
      description:
        "Gets the Log Analytics clusters in a subscription via GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/clusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/clusters",
      operationId: "Clusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Gets the Log Analytics clusters in a resource group.",
      method: "GET",
      path: RG_BASE,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Log Analytics cluster instance.",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "Clusters_Delete",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<void> =>
          client.clustersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_get",
      description: "Gets a Log Analytics cluster instance.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "Clusters_Get",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<Cluster> =>
          client.clustersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_update",
      description: "Updates a Log Analytics cluster with a partial payload (PATCH).",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "Clusters_Update",
      inputSchema: clusterWithPatchBodySchema,
      handler: (input) =>
        run(clusterWithPatchBodySchema, input, async (parsed): Promise<Cluster> =>
          client.clustersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as ClusterPatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Log Analytics cluster (PUT, long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: clusterWithBodySchema,
      handler: (input) =>
        run(clusterWithBodySchema, input, async (parsed): Promise<Cluster> =>
          client.clustersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as Cluster,
            { apiVersion: parsed.apiVersion }
          )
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
