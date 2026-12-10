import { z } from "zod";
import {
  ApiError,
  DatabricksClient,
  type ClientOptions,
  type OperationListResult,
  type Workspace,
  type WorkspaceListResult,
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

/** Semantic MCP server exposing every operation of the Databricks ARM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-databricks-2018-04-01-swagger";
const SERVER_VERSION = "2018.4.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ARM api-version query parameter, defaults to 2018-04-01");

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .describe("The name of the resource group. The name is case insensitive"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspacePathSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
    resourceGroupName: z.string().min(1).max(90).describe("The name of the resource group"),
    workspaceName: z.string().min(3).max(64).describe("The name of the workspace"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const customParameterTypeSchema = z.enum(["Bool", "Object", "String"]);

const customStringParameterSchema = z
  .object({ type: customParameterTypeSchema.optional(), value: z.string() })
  .strict();

const customBooleanParameterSchema = z
  .object({ type: customParameterTypeSchema.optional(), value: z.boolean() })
  .strict();

const customObjectParameterSchema = z
  .object({ type: customParameterTypeSchema.optional(), value: z.record(z.unknown()) })
  .strict();

const customParametersSchema = z
  .object({
    amlWorkspaceId: customStringParameterSchema.optional(),
    customPrivateSubnetName: customStringParameterSchema.optional(),
    customPublicSubnetName: customStringParameterSchema.optional(),
    customVirtualNetworkId: customStringParameterSchema.optional(),
    enableNoPublicIp: customBooleanParameterSchema.optional(),
    loadBalancerBackendPoolName: customStringParameterSchema.optional(),
    loadBalancerId: customStringParameterSchema.optional(),
    relayNamespaceName: customStringParameterSchema.optional(),
    resourceTags: customObjectParameterSchema.optional(),
    storageAccountName: customStringParameterSchema.optional(),
    storageAccountSkuName: customStringParameterSchema.optional(),
    vnetAddressPrefix: customStringParameterSchema.optional(),
  })
  .strict();

const workspacePropertiesSchema = z
  .object({
    managedResourceGroupId: z.string().describe("The managed resource group Id"),
    authorizations: z
      .array(
        z
          .object({ principalId: z.string(), roleDefinitionId: z.string() })
          .strict()
          .describe("The workspace provider authorization")
      )
      .optional(),
    parameters: customParametersSchema.optional(),
    provisioningState: z
      .enum([
        "Accepted",
        "Running",
        "Ready",
        "Creating",
        "Created",
        "Deleting",
        "Deleted",
        "Canceled",
        "Failed",
        "Succeeded",
        "Updating",
      ])
      .optional()
      .describe("Provisioning status of the workspace"),
    uiDefinitionUri: z.string().optional().describe("The blob URI of the UI definition file"),
  })
  .strict();

const workspaceBodySchema = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: workspacePropertiesSchema,
    sku: z.object({ name: z.string(), tier: z.string().optional() }).strict().optional(),
  })
  .strict();

const workspaceUpdateBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const createOrUpdateSchema = workspacePathSchema.extend({ workspace: workspaceBodySchema }).strict();

const updateSchema = workspacePathSchema.extend({ workspaceUpdate: workspaceUpdateBodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: DatabricksClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available Microsoft.Databricks resource provider operations from GET /providers/Microsoft.Databricks/operations.",
      method: "GET",
      path: "/providers/Microsoft.Databricks/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_list_by_subscription",
      description:
        "Gets all the Databricks workspaces within a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces",
      operationId: "Workspaces_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<WorkspaceListResult> =>
            client.listWorkspacesBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "workspaces_list_by_resource_group",
      description:
        "Gets all the Databricks workspaces within a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces",
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<WorkspaceListResult> =>
            client.listWorkspacesByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "workspaces_get",
      description:
        "Gets a single Databricks workspace from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
      operationId: "Workspaces_Get",
      inputSchema: workspacePathSchema,
      handler: (input) =>
        run(
          workspacePathSchema,
          input,
          async (parsed): Promise<Workspace> =>
            client.getWorkspace({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "workspaces_create_or_update",
      description:
        "Creates a new Databricks workspace from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Workspace> =>
            client.createOrUpdateWorkspace(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                workspaceName: parsed.workspaceName,
                apiVersion: parsed.apiVersion,
              },
              parsed.workspace
            )
        ),
    },
    {
      name: "workspaces_update",
      description:
        "Updates an existing Databricks workspace from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
      operationId: "Workspaces_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Workspace> =>
            client.updateWorkspace(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                workspaceName: parsed.workspaceName,
                apiVersion: parsed.apiVersion,
              },
              parsed.workspaceUpdate
            )
        ),
    },
    {
      name: "workspaces_delete",
      description:
        "Deletes a Databricks workspace from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
      operationId: "Workspaces_Delete",
      inputSchema: workspacePathSchema,
      handler: (input) =>
        run(workspacePathSchema, input, async (parsed): Promise<void> => {
          await client.deleteWorkspace({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DatabricksClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DatabricksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DatabricksClient());

export type { ClientOptions };
