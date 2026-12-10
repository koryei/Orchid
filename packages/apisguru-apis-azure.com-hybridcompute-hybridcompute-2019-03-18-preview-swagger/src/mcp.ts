import { z } from "zod";
import {
  ApiError,
  HybridComputeClient,
  type ErrorDetail,
  type GetMachineParams,
  type Machine,
  type MachineListResult,
  type MachineReconnect,
  type MachineUpdate,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Hybrid Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-03-18-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const machineNameSchema = z.string().min(1).describe("The name of the hybrid machine.");

const identitySchema = z
  .object({
    principalId: z.string().optional().describe("The identity's principal id."),
    tenantId: z.string().optional().describe("The identity's tenant id."),
    type: z.string().optional().describe("The identity type."),
  })
  .strict();

const osProfileSchema = z
  .object({
    computerName: z.string().optional().describe("Specifies the host OS name of the hybrid machine."),
  })
  .strict();

const errorDetailSchema: z.ZodType<ErrorDetail> = z.lazy(() =>
  z
    .object({
      code: z.string().describe("The error's code."),
      message: z.string().describe("A human readable error message."),
      target: z.string().optional().describe("Indicates which property in the request is responsible."),
      details: z.array(errorDetailSchema).optional().describe("Additional error details."),
    })
    .strict()
);

const machinePropertiesSchema = z
  .object({
    agentVersion: z.string().optional().describe("The hybrid machine agent full version."),
    clientPublicKey: z.string().optional().describe("Public Key provided by the client."),
    displayName: z.string().optional().describe("Specifies the hybrid machine display name."),
    errorDetails: z.array(errorDetailSchema).optional().describe("Details about the error state."),
    lastStatusChange: z.string().optional().describe("The time of the last status change."),
    machineFqdn: z.string().optional().describe("Specifies the hybrid machine FQDN."),
    osName: z.string().optional().describe("The Operating System running on the hybrid machine."),
    osProfile: osProfileSchema.optional(),
    osVersion: z.string().optional().describe("The version of the Operating System."),
    physicalLocation: z.string().optional().describe("Resource's Physical Location."),
    provisioningState: z.string().optional().describe("The provisioning state."),
    status: z
      .enum(["Connected", "Disconnected", "Error"])
      .optional()
      .describe("The status of the hybrid machine agent."),
    vmId: z.string().optional().describe("Specifies the hybrid machine unique ID."),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const machineSchema: z.ZodType<Machine> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    identity: identitySchema.optional(),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type."),
    properties: machinePropertiesSchema.optional(),
  })
  .strict();

const updateResourceSchema = z.object({ tags: tagsSchema.optional() }).strict();

const machineUpdateSchema: z.ZodType<MachineUpdate> = updateResourceSchema
  .extend({
    identity: identitySchema.optional(),
    properties: z
      .object({ physicalLocation: z.string().optional().describe("Resource's Physical Location.") })
      .strict()
      .optional(),
  })
  .strict();

const machineReconnectSchema: z.ZodType<MachineReconnect> = z
  .object({
    properties: z
      .object({
        clientPublicKey: z.string().optional().describe("Public Key provided by the client."),
        vmId: z.string().optional().describe("Specifies the hybrid machine unique ID."),
      })
      .strict()
      .optional(),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const machineKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: machineNameSchema,
  })
  .strict();

const getMachineSchema = machineKeySchema
  .extend({
    expand: z
      .enum(["instanceView"])
      .optional()
      .describe("The expand expression to apply on the operation."),
  })
  .strict();

const createOrUpdateSchema = machineKeySchema
  .extend({ body: machineSchema.describe("Parameters supplied to the Create hybrid machine operation.") })
  .strict();

const updateSchema = machineKeySchema
  .extend({ body: machineUpdateSchema.describe("Parameters supplied to the Update hybrid machine operation.") })
  .strict();

const reconnectSchema = machineKeySchema
  .extend({
    body: machineReconnectSchema.describe("Parameters supplied to the Reconnect hybrid machine operation."),
  })
  .strict();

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
export function createMcpTools(client: HybridComputeClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Gets a list of hybrid compute operations.",
      method: "GET",
      path: "/providers/Microsoft.HybridCompute/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "machines_list_by_subscription",
      description:
        "Lists all the hybrid machines in the specified subscription. Use the nextLink property in the response to get the next page.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
      operationId: "Machines_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<MachineListResult> => client.listMachinesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "machines_list_by_resource_group",
      description:
        "Lists all the hybrid machines in the specified resource group. Use the nextLink property in the response to get the next page.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      operationId: "Machines_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<MachineListResult> =>
            client.listMachinesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "machines_get",
      description: "Retrieves information about the model view or the instance view of a hybrid machine.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Get",
      inputSchema: getMachineSchema,
      handler: (input) =>
        run(
          getMachineSchema,
          input,
          async (parsed): Promise<Machine> => {
            const params: GetMachineParams =
              parsed.expand === undefined ? {} : { expand: parsed.expand };
            return client.getMachine(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, params);
          }
        ),
    },
    {
      name: "machines_create_or_update",
      description: "The operation to create or update a hybrid machine resource identity in Azure.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Machine> =>
            client.createOrUpdateMachine(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parsed.body)
        ),
    },
    {
      name: "machines_update",
      description: "The operation to update a hybrid machine.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Machine> =>
            client.updateMachine(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parsed.body)
        ),
    },
    {
      name: "machines_delete",
      description: "The operation to remove a hybrid machine identity in Azure.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Delete",
      inputSchema: machineKeySchema,
      handler: (input) =>
        run(machineKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteMachine(parsed.subscriptionId, parsed.resourceGroupName, parsed.name);
          return null;
        }),
    },
    {
      name: "machines_reconnect",
      description: "The operation to reconnect a hybrid machine resource to its identity in Azure.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect",
      operationId: "Machines_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(
          reconnectSchema,
          input,
          async (parsed): Promise<Machine> =>
            client.reconnectMachine(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HybridComputeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HybridComputeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HybridComputeClient());
