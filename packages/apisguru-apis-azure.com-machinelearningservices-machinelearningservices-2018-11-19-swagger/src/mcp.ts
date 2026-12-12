import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AmlComputeNodesInformation,
  type ClientOptions,
  type ComputeResource,
  type ComputeSecrets,
  type ListUsagesResult,
  type ListWorkspaceKeysResult,
  type OperationListResult,
  type PaginatedComputeResourcesList,
  type VirtualMachineSizeListResult,
  type Workspace,
  type WorkspaceListResult,
} from "./client";
import { assertSafeInput, redactBearerTokens } from "./security";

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

/** Semantic MCP server exposing every operation of the AML Workspaces RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-11-19-swagger";
const SERVER_VERSION = "0.0.1";

/** Limits for untrusted MCP input (depth, nodes, string length). */
export const MCP_INPUT_LIMITS = { maxDepth: 16, maxNodes: 5_000, maxStringLength: 4_096 } as const;

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearningServices/operations";
const LOCATION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}";
const WORKSPACES_BY_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces";
const WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces";
const WORKSPACE_PATH = `${WORKSPACES_PATH}/{workspaceName}`;
const COMPUTES_PATH = `${WORKSPACE_PATH}/computes`;
const COMPUTE_PATH = `${COMPUTES_PATH}/{computeName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "api-version must look like 2018-11-19")
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-19");

/**
 * A single ARM path segment: bounded length, no dot segments, no slash or
 * backslash (so it cannot traverse) and no control characters.
 */
const pathSegment = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^(?!\.{1,2}\/?$)[^/\\\u0000-\u001F\u007F]+$/, `Invalid ${label}`);

const subscriptionIdSchema = pathSegment("subscription identifier").describe("Azure subscription identifier.");

const resourceGroupNameSchema = pathSegment("resource group name").describe(
  "Name of the resource group in which the workspace is located."
);

const workspaceNameSchema = pathSegment("workspace name").describe("Name of the Azure Machine Learning workspace.");

const computeNameSchema = pathSegment("compute name").describe("Name of the Azure Machine Learning compute.");

const locationSchema = pathSegment("location").describe(
  "The Azure location/region for which resources are queried, e.g. eastus."
);

const skipTokenSchema = z
  .string()
  .min(1)
  .max(2_048)
  .optional()
  .describe("Continuation token for pagination.");

const tagsSchema = z
  .record(z.string().max(512))
  .refine((tags) => !Object.keys(tags).some((key) => key === "__proto__" || key === "constructor"), {
    message: "Forbidden tag key",
  })
  .optional()
  .describe("Resource tags defined as key/value pairs.");

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned"]).optional(),
  })
  .strict()
  .optional();

const workspacePropertiesSchema = z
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

const workspaceSchema = z
  .object({
    location: z.string().optional(),
    identity: identitySchema,
    tags: tagsSchema,
    properties: workspacePropertiesSchema.optional(),
  })
  .strict()
  .describe("An object that represents a machine learning workspace.");

const workspaceUpdateParametersSchema = z
  .object({
    tags: tagsSchema,
    properties: z
      .object({
        description: z.string().optional(),
        friendlyName: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The parameters for updating a machine learning workspace.");

const scaleSettingsSchema = z
  .object({
    maxNodeCount: z.number().int().describe("Max number of nodes to use."),
    minNodeCount: z.number().int().optional().describe("Min number of nodes to use."),
    nodeIdleTimeBeforeScaleDown: z
      .string()
      .optional()
      .describe("Node idle time before scaling down amlCompute, ISO 8601 duration."),
  })
  .strict();

const computeResourceSchema = z
  .object({
    location: z.string().optional().describe("Specifies the location of the resource."),
    tags: tagsSchema,
    properties: z
      .object({
        computeType: z
          .enum(["AKS", "AmlCompute", "DataFactory", "VirtualMachine", "HDInsight", "Databricks", "DataLakeAnalytics"])
          .describe("The type of compute."),
        computeLocation: z.string().optional(),
        description: z.string().optional(),
        resourceId: z.string().optional(),
      })
      .strict()
      .describe("Machine Learning compute object."),
  })
  .strict()
  .describe("Machine Learning compute object wrapped into an ARM resource envelope.");

const clusterUpdateParametersSchema = z
  .object({
    properties: z
      .object({ scaleSettings: scaleSettingsSchema.optional() })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Additional parameters for compute update.");

const workspaceParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const computeParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    computeName: computeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
  const safeMessage = redactBearerTokens(message);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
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
    assertSafeInput(input, MCP_INPUT_LIMITS);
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

function listToolsGroup(client: OrchidClient): McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available Azure Machine Learning Workspaces REST API operations from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "usages_list",
      description:
        "Gets the current usage information as well as limits for AML resources for the given subscription and " +
        `location from GET ${LOCATION_PATH}/usages.`,
      method: "GET",
      path: `${LOCATION_PATH}/usages`,
      operationId: "Usages_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: locationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: locationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<ListUsagesResult> =>
            client.usagesList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_machine_sizes_list",
      description: `Returns supported VM sizes in a location from GET ${LOCATION_PATH}/vmSizes.`,
      method: "GET",
      path: `${LOCATION_PATH}/vmSizes`,
      operationId: "VirtualMachineSizes_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: locationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: locationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<VirtualMachineSizeListResult> =>
            client.virtualMachineSizesList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "workspaces_list_by_subscription",
      description:
        "Lists all the available machine learning workspaces under the specified subscription from GET " +
        `${WORKSPACES_BY_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: WORKSPACES_BY_SUBSCRIPTION_PATH,
      operationId: "Workspaces_ListBySubscription",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          skipToken: skipTokenSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              skipToken: skipTokenSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<WorkspaceListResult> =>
            client.workspacesListBySubscription({
              subscriptionId: parsed.subscriptionId,
              skipToken: parsed.skipToken,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "workspaces_list_by_resource_group",
      description:
        "Lists all the available machine learning workspaces under the specified resource group from GET " +
        `${WORKSPACES_PATH}.`,
      method: "GET",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          skipToken: skipTokenSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              skipToken: skipTokenSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<WorkspaceListResult> =>
            client.workspacesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              skipToken: parsed.skipToken,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
  ];
}

function workspaceToolsGroup(client: OrchidClient): McpTool[] {
  return [
    {
      name: "workspaces_delete",
      description: `Deletes a machine learning workspace from DELETE ${WORKSPACE_PATH}.`,
      method: "DELETE",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Delete",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed): Promise<void> =>
          client.workspacesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_get",
      description: `Gets the properties of the specified machine learning workspace from GET ${WORKSPACE_PATH}.`,
      method: "GET",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Get",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed): Promise<Workspace> =>
          client.workspacesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_update",
      description: `Updates a machine learning workspace with the specified parameters from PATCH ${WORKSPACE_PATH}.`,
      method: "PATCH",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workspaceName: workspaceNameSchema,
          body: workspaceUpdateParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workspaceName: workspaceNameSchema,
              body: workspaceUpdateParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Workspace> =>
            client.workspacesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "workspaces_create_or_update",
      description: `Creates or updates a workspace with the specified parameters from PUT ${WORKSPACE_PATH}.`,
      method: "PUT",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workspaceName: workspaceNameSchema,
          body: workspaceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workspaceName: workspaceNameSchema,
              body: workspaceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Workspace> =>
            client.workspacesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "machine_learning_compute_list_by_workspace",
      description: `Gets computes in the specified workspace from GET ${COMPUTES_PATH}.`,
      method: "GET",
      path: COMPUTES_PATH,
      operationId: "MachineLearningCompute_ListByWorkspace",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workspaceName: workspaceNameSchema,
          skipToken: skipTokenSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workspaceName: workspaceNameSchema,
              skipToken: skipTokenSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<PaginatedComputeResourcesList> =>
            client.machineLearningComputeListByWorkspace({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              skipToken: parsed.skipToken,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "machine_learning_compute_delete",
      description: `Deletes the specified Machine Learning compute from DELETE ${COMPUTE_PATH}.`,
      method: "DELETE",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Delete",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workspaceName: workspaceNameSchema,
          computeName: computeNameSchema,
          underlyingResourceAction: z
            .enum(["Delete", "Detach"])
            .describe("Delete the underlying compute, or detach it from the workspace."),
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workspaceName: workspaceNameSchema,
              computeName: computeNameSchema,
              underlyingResourceAction: z.enum(["Delete", "Detach"]),
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.machineLearningComputeDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              computeName: parsed.computeName,
              underlyingResourceAction: parsed.underlyingResourceAction,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "machine_learning_compute_get",
      description: `Gets the compute definition by its name from GET ${COMPUTE_PATH}.`,
      method: "GET",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Get",
      inputSchema: computeParamsSchema,
      handler: (input) =>
        run(computeParamsSchema, input, async (parsed): Promise<ComputeResource> =>
          client.machineLearningComputeGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_update",
      description: `Updates the properties of a compute from PATCH ${COMPUTE_PATH}.`,
      method: "PATCH",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workspaceName: workspaceNameSchema,
          computeName: computeNameSchema,
          body: clusterUpdateParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workspaceName: workspaceNameSchema,
              computeName: computeNameSchema,
              body: clusterUpdateParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<ComputeResource> =>
            client.machineLearningComputeUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              computeName: parsed.computeName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
  ];
}

function computeToolsGroup(client: OrchidClient): McpTool[] {
  return [
    {
      name: "machine_learning_compute_create_or_update",
      description: `Creates or updates a compute from PUT ${COMPUTE_PATH}.`,
      method: "PUT",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workspaceName: workspaceNameSchema,
          computeName: computeNameSchema,
          body: computeResourceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workspaceName: workspaceNameSchema,
              computeName: computeNameSchema,
              body: computeResourceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<ComputeResource> =>
            client.machineLearningComputeCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              computeName: parsed.computeName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "machine_learning_compute_list_keys",
      description: `Gets secrets related to Machine Learning compute from POST ${COMPUTE_PATH}/listKeys.`,
      method: "POST",
      path: `${COMPUTE_PATH}/listKeys`,
      operationId: "MachineLearningCompute_ListKeys",
      inputSchema: computeParamsSchema,
      handler: (input) =>
        run(computeParamsSchema, input, async (parsed): Promise<ComputeSecrets> =>
          client.machineLearningComputeListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_list_nodes",
      description: `Gets details of all the compute nodes in the compute from POST ${COMPUTE_PATH}/listNodes.`,
      method: "POST",
      path: `${COMPUTE_PATH}/listNodes`,
      operationId: "MachineLearningCompute_ListNodes",
      inputSchema: computeParamsSchema,
      handler: (input) =>
        run(computeParamsSchema, input, async (parsed): Promise<AmlComputeNodesInformation> =>
          client.machineLearningComputeListNodes({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            computeName: parsed.computeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_list_keys",
      description: `Lists all the keys associated with this workspace from POST ${WORKSPACE_PATH}/listKeys.`,
      method: "POST",
      path: `${WORKSPACE_PATH}/listKeys`,
      operationId: "Workspaces_ListKeys",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed): Promise<ListWorkspaceKeysResult> =>
          client.workspacesListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_resync_keys",
      description: `Resyncs all the keys associated with this workspace from POST ${WORKSPACE_PATH}/resyncKeys.`,
      method: "POST",
      path: `${WORKSPACE_PATH}/resyncKeys`,
      operationId: "Workspaces_ResyncKeys",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed): Promise<void> =>
          client.workspacesResyncKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    ...listToolsGroup(client),
    ...workspaceToolsGroup(client),
    ...computeToolsGroup(client),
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
