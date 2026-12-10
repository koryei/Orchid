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

/** Semantic MCP server exposing every operation of the Azure ML Workspaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription identifier; defaults to the client subscription");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Azure Machine Learning resource provider API version, e.g. 2019-06-01");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group in which the workspace is located");
const workspaceName = z.string().min(1).describe("Name of the Azure Machine Learning workspace");
const computeName = z.string().min(1).describe("Name of the Azure Machine Learning compute");
const location = z.string().min(1).describe("The Azure location/region, e.g. eastus");
const skipToken = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token for pagination ($skiptoken)");

const scopeShape = { subscriptionId, apiVersion };
const locationShape = { ...scopeShape, location };
const workspaceShape = { ...scopeShape, resourceGroupName, workspaceName };
const computeShape = { ...workspaceShape, computeName };

const quotaUnit = z.enum(["Count"]).optional().describe("Unit of quota measurement");

const quotaUpdateBody = z
  .object({
    value: z
      .array(
        z
          .object({
            id: z.string().optional().describe("Specifies the resource ID"),
            limit: z.number().optional().describe("The maximum permitted quota of the resource"),
            type: z.string().optional().describe("Specifies the resource type"),
            unit: quotaUnit,
          })
          .strict()
      )
      .optional()
      .describe("The list of quotas to update"),
  })
  .strict()
  .describe("Quota update parameters");

const workspacePropertiesBody = z
  .object({
    applicationInsights: z.string().optional(),
    containerRegistry: z.string().optional(),
    description: z.string().optional(),
    discoveryUrl: z.string().optional(),
    friendlyName: z.string().optional(),
    keyVault: z.string().optional(),
    storageAccount: z.string().optional(),
  })
  .strict();

const workspaceUpdateBody = z
  .object({
    properties: z
      .object({ description: z.string().optional(), friendlyName: z.string().optional() })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional().describe("Resource tags for the workspace"),
  })
  .strict()
  .describe("The parameters for updating a machine learning workspace");

const workspaceBody = z
  .object({
    location: z.string().min(1).optional().describe("Location of the workspace"),
    tags: z.record(z.string()).optional(),
    properties: workspacePropertiesBody.optional(),
  })
  .strict()
  .describe("The parameters for creating or updating a machine learning workspace");

const scaleSettingsBody = z
  .object({
    maxNodeCount: z.number().int().describe("Max number of nodes to use"),
    minNodeCount: z.number().int().optional().describe("Min number of nodes to use"),
    nodeIdleTimeBeforeScaleDown: z.string().optional().describe("Idle time before scaling down"),
  })
  .strict();

const computeUpdateBody = z
  .object({ properties: z.object({ scaleSettings: scaleSettingsBody.optional() }).strict().optional() })
  .strict()
  .describe("AmlCompute update parameters");

const computeBody = z
  .object({
    location: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        computeType: z
          .enum([
            "AKS",
            "AmlCompute",
            "DataFactory",
            "VirtualMachine",
            "HDInsight",
            "Databricks",
            "DataLakeAnalytics",
          ])
          .describe("The type of compute"),
        computeLocation: z.string().optional().describe("Location of the underlying compute"),
        description: z.string().optional().describe("Description of the compute"),
        resourceId: z.string().optional().describe("ARM resource id of the underlying compute"),
        properties: z.record(z.unknown()).optional().describe("Compute-specific properties"),
      })
      .strict(),
  })
  .strict()
  .describe("Machine Learning compute definition");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const operationsSchema = z.object(scopeShape).strict();
  const quotasListSchema = z.object(locationShape).strict();
  const quotasUpdateSchema = z.object({ ...locationShape, body: quotaUpdateBody }).strict();
  const usagesListSchema = z
    .object({ ...locationShape, expandChildren: z.string().min(1).optional() })
    .strict();
  const vmSizesSchema = z.object(locationShape).strict();
  const workspacesBySubscriptionSchema = z.object({ ...scopeShape, skipToken }).strict();
  const workspacesByResourceGroupSchema = z
    .object({ ...scopeShape, resourceGroupName, skipToken })
    .strict();
  const workspaceOnlySchema = z.object(workspaceShape).strict();
  const workspaceUpdateSchema = z.object({ ...workspaceShape, body: workspaceUpdateBody }).strict();
  const workspaceCreateSchema = z.object({ ...workspaceShape, body: workspaceBody }).strict();
  const computesListSchema = z.object({ ...workspaceShape, skipToken }).strict();
  const computeDeleteSchema = z
    .object({
      ...computeShape,
      underlyingResourceAction: z
        .enum(["Delete", "Detach"])
        .describe("Delete the underlying compute, or detach it from the workspace"),
    })
    .strict();
  const computeOnlySchema = z.object(computeShape).strict();
  const computeUpdateSchema = z.object({ ...computeShape, body: computeUpdateBody }).strict();
  const computeCreateSchema = z.object({ ...computeShape, body: computeBody }).strict();

  return [
    {
      name: "operations_list",
      description: "Lists all available Azure Machine Learning Workspaces REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.MachineLearningServices/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, (parsed) =>
          client.operationsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "quotas_list",
      description: "Gets the currently assigned workspace quotas by VM family for a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/Quotas",
      operationId: "Quotas_List",
      inputSchema: quotasListSchema,
      handler: (input) =>
        run(quotasListSchema, input, (parsed) =>
          client.quotasList({
            location: parsed.location,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "quotas_update",
      description: "Updates the quota for each VM family in a workspace location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/updateQuotas",
      operationId: "Quotas_Update",
      inputSchema: quotasUpdateSchema,
      handler: (input) =>
        run(quotasUpdateSchema, input, (parsed) =>
          client.quotasUpdate(
            { location: parsed.location, subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
            parsed.body
          )
        ),
    },
    {
      name: "usages_list",
      description:
        "Gets current usage information as well as limits for AML resources for a subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: usagesListSchema,
      handler: (input) =>
        run(usagesListSchema, input, (parsed) =>
          client.usagesList({
            location: parsed.location,
            expandChildren: parsed.expandChildren,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machine_sizes_list",
      description: "Returns the VM sizes supported by AmlCompute in a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes",
      operationId: "VirtualMachineSizes_List",
      inputSchema: vmSizesSchema,
      handler: (input) =>
        run(vmSizesSchema, input, (parsed) =>
          client.virtualMachineSizesList({
            location: parsed.location,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_list_by_subscription",
      description: "Lists all machine learning workspaces under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces",
      operationId: "Workspaces_ListBySubscription",
      inputSchema: workspacesBySubscriptionSchema,
      handler: (input) =>
        run(workspacesBySubscriptionSchema, input, (parsed) =>
          client.workspacesListBySubscription({
            skipToken: parsed.skipToken,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_list_by_resource_group",
      description: "Lists all machine learning workspaces under the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces",
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: workspacesByResourceGroupSchema,
      handler: (input) =>
        run(workspacesByResourceGroupSchema, input, (parsed) =>
          client.workspacesListByResourceGroup({
            resourceGroupName: parsed.resourceGroupName,
            skipToken: parsed.skipToken,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_delete",
      description: "Deletes a machine learning workspace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
      operationId: "Workspaces_Delete",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.workspacesDelete({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_get",
      description: "Gets the properties of the specified machine learning workspace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
      operationId: "Workspaces_Get",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.workspacesGet({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_update",
      description: "Updates a machine learning workspace with the specified parameters.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
      operationId: "Workspaces_Update",
      inputSchema: workspaceUpdateSchema,
      handler: (input) =>
        run(workspaceUpdateSchema, input, (parsed) =>
          client.workspacesUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "workspaces_create_or_update",
      description: "Creates or updates a workspace with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: workspaceCreateSchema,
      handler: (input) =>
        run(workspaceCreateSchema, input, (parsed) =>
          client.workspacesCreateOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "machine_learning_compute_list_by_workspace",
      description: "Gets the computes in the specified workspace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes",
      operationId: "MachineLearningCompute_ListByWorkspace",
      inputSchema: computesListSchema,
      handler: (input) =>
        run(computesListSchema, input, (parsed) =>
          client.machineLearningComputeListByWorkspace({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            skipToken: parsed.skipToken,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_delete",
      description: "Deletes the specified Machine Learning compute.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
      operationId: "MachineLearningCompute_Delete",
      inputSchema: computeDeleteSchema,
      handler: (input) =>
        run(computeDeleteSchema, input, (parsed) =>
          client.machineLearningComputeDelete({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            underlyingResourceAction: parsed.underlyingResourceAction,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_get",
      description:
        "Gets the compute definition by name; secrets are not returned, use listKeys for those.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
      operationId: "MachineLearningCompute_Get",
      inputSchema: computeOnlySchema,
      handler: (input) =>
        run(computeOnlySchema, input, (parsed) =>
          client.machineLearningComputeGet({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_update",
      description:
        "Updates properties of a compute; overwrites the compute if it exists (nonrecoverable).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
      operationId: "MachineLearningCompute_Update",
      inputSchema: computeUpdateSchema,
      handler: (input) =>
        run(computeUpdateSchema, input, (parsed) =>
          client.machineLearningComputeUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              computeName: parsed.computeName,
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "machine_learning_compute_create_or_update",
      description:
        "Creates or updates a compute; overwrites the compute if it exists (nonrecoverable).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
      operationId: "MachineLearningCompute_CreateOrUpdate",
      inputSchema: computeCreateSchema,
      handler: (input) =>
        run(computeCreateSchema, input, (parsed) =>
          client.machineLearningComputeCreateOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              computeName: parsed.computeName,
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "machine_learning_compute_list_keys",
      description:
        "Gets secrets related to a Machine Learning compute (storage keys, service credentials).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listKeys",
      operationId: "MachineLearningCompute_ListKeys",
      inputSchema: computeOnlySchema,
      handler: (input) =>
        run(computeOnlySchema, input, (parsed) =>
          client.machineLearningComputeListKeys({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_list_nodes",
      description: "Gets details (IP address, port) of all compute nodes in the compute.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listNodes",
      operationId: "MachineLearningCompute_ListNodes",
      inputSchema: computeOnlySchema,
      handler: (input) =>
        run(computeOnlySchema, input, (parsed) =>
          client.machineLearningComputeListNodes({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_list_keys",
      description:
        "Lists all keys associated with a workspace (storage account, app insights, container registry).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/listKeys",
      operationId: "Workspaces_ListKeys",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.workspacesListKeys({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_resync_keys",
      description:
        "Resyncs all keys associated with a workspace (storage account, app insights, container registry).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/resyncKeys",
      operationId: "Workspaces_ResyncKeys",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.workspacesResyncKeys({
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            subscriptionId: parsed.subscriptionId,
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
