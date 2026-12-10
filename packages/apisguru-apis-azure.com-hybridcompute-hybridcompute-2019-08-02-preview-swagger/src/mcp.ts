import { z } from "zod";
import {
  ApiError,
  HybridComputeClient,
  type Machine,
  type MachineExtension,
  type MachineExtensionsListResult,
  type MachineListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-08-02-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const machineNameSchema = z.string().min(1).describe("The name of the hybrid machine.");
const extensionNameSchema = z.string().min(1).describe("The name of the machine extension.");

const identitySchema = z
  .object({
    principalId: z.string().optional().describe("The identity's principal id."),
    tenantId: z.string().optional().describe("The identity's tenant id."),
    type: z.string().optional().describe("The identity type."),
  })
  .strict();

const machinePropertiesSchema = z
  .object({
    clientPublicKey: z.string().optional().describe("Public key used during onboarding."),
    osName: z.string().optional().describe("The operating system name."),
    osVersion: z.string().optional().describe("The operating system version."),
    physicalLocation: z.string().optional().describe("The resource physical location."),
    extensions: z.array(z.record(z.unknown())).optional().describe("Machine extension instance views."),
  })
  .strict();

const machineSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    id: z.string().optional().describe("Resource id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    identity: identitySchema.optional().describe("Managed identity."),
    properties: machinePropertiesSchema.optional().describe("Machine properties."),
  })
  .strict();

const machineUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
    identity: identitySchema.optional().describe("Managed identity."),
    properties: z
      .object({ physicalLocation: z.string().optional().describe("The resource physical location.") })
      .strict()
      .optional()
      .describe("Updatable machine properties."),
  })
  .strict();

const machineReconnectSchema = z
  .object({
    properties: z
      .object({
        clientPublicKey: z.string().optional().describe("Public key used during onboarding."),
        vmId: z.string().optional().describe("The hybrid machine unique id."),
      })
      .strict()
      .optional()
      .describe("Reconnect properties."),
  })
  .strict();

const machineExtensionPropertiesSchema = z
  .object({
    autoUpgradeMinorVersion: z.boolean().optional().describe("Upgrade to the newest minor version."),
    forceUpdateTag: z.string().optional().describe("Force an update of the extension handler."),
    protectedSettings: z.record(z.unknown()).optional().describe("Protected extension settings."),
    publisher: z.string().optional().describe("The extension handler publisher."),
    settings: z.record(z.unknown()).optional().describe("Public extension settings."),
    type: z.string().optional().describe("The extension type."),
    typeHandlerVersion: z.string().optional().describe("The extension handler version."),
  })
  .strict();

const machineExtensionSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    id: z.string().optional().describe("Resource id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: machineExtensionPropertiesSchema.optional().describe("Extension properties."),
  })
  .strict();

const machineExtensionUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: machineExtensionPropertiesSchema.optional().describe("Extension properties."),
  })
  .strict();

const operationsListSchema = z.object({}).strict();

const machinesListBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const machinesListByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const machineKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: machineNameSchema,
  })
  .strict();

const machineGetSchema = machineKeySchema
  .extend({
    expand: z
      .enum(["instanceView"])
      .optional()
      .describe("The expand expression to apply on the operation."),
  })
  .strict();

const machineCreateSchema = machineKeySchema
  .extend({ body: machineSchema.describe("Parameters supplied to the create hybrid machine operation.") })
  .strict();

const machineUpdateRequestSchema = machineKeySchema
  .extend({ body: machineUpdateSchema.describe("Parameters supplied to the update hybrid machine operation.") })
  .strict();

const machineReconnectRequestSchema = machineKeySchema
  .extend({ body: machineReconnectSchema.describe("Parameters supplied to the reconnect operation.") })
  .strict();

const extensionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: machineNameSchema,
    extensionName: extensionNameSchema,
  })
  .strict();

const machineExtensionsListSchema = machineKeySchema
  .extend({ expand: z.string().optional().describe("The expand expression to apply on the operation.") })
  .strict();

const machineExtensionCreateSchema = extensionKeySchema
  .extend({ body: machineExtensionSchema.describe("Parameters supplied to the create extension operation.") })
  .strict();

const machineExtensionUpdateRequestSchema = extensionKeySchema
  .extend({ body: machineExtensionUpdateSchema.describe("Parameters supplied to the update extension operation.") })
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
export function createMcpTools(client: HybridComputeClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Gets a list of hybrid compute operations.",
      method: "GET",
      path: "/providers/Microsoft.HybridCompute/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "machines_list_by_subscription",
      description: "Lists all the hybrid machines in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
      operationId: "Machines_ListBySubscription",
      inputSchema: machinesListBySubscriptionSchema,
      handler: (input) =>
        run(
          machinesListBySubscriptionSchema,
          input,
          async (parsed): Promise<MachineListResult> =>
            client.listMachinesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "machines_list_by_resource_group",
      description: "Lists all the hybrid machines in the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      operationId: "Machines_ListByResourceGroup",
      inputSchema: machinesListByResourceGroupSchema,
      handler: (input) =>
        run(
          machinesListByResourceGroupSchema,
          input,
          async (parsed): Promise<MachineListResult> =>
            client.listMachinesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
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
      name: "machines_get",
      description: "Retrieves information about the model view or the instance view of a hybrid machine.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Get",
      inputSchema: machineGetSchema,
      handler: (input) =>
        run(machineGetSchema, input, async (parsed): Promise<Machine> =>
          client.getMachine(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.expand === undefined ? {} : { expand: parsed.expand }
          )
        ),
    },
    {
      name: "machines_update",
      description: "The operation to update a hybrid machine.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Update",
      inputSchema: machineUpdateRequestSchema,
      handler: (input) =>
        run(machineUpdateRequestSchema, input, async (parsed): Promise<Machine> =>
          client.updateMachine(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parsed.body)
        ),
    },
    {
      name: "machines_create_or_update",
      description: "The operation to create or update a hybrid machine resource identity in Azure.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_CreateOrUpdate",
      inputSchema: machineCreateSchema,
      handler: (input) =>
        run(machineCreateSchema, input, async (parsed): Promise<Machine> =>
          client.createOrUpdateMachine(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.body
          )
        ),
    },
    {
      name: "machine_extensions_list",
      description: "The operation to get all extensions of a non-Azure machine.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions",
      operationId: "MachineExtensions_List",
      inputSchema: machineExtensionsListSchema,
      handler: (input) =>
        run(machineExtensionsListSchema, input, async (parsed): Promise<MachineExtensionsListResult> =>
          client.listMachineExtensions(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.expand === undefined ? {} : { expand: parsed.expand }
          )
        ),
    },
    {
      name: "machine_extensions_delete",
      description: "The operation to delete the extension.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_Delete",
      inputSchema: extensionKeySchema,
      handler: (input) =>
        run(extensionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteMachineExtension(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.extensionName
          );
          return null;
        }),
    },
    {
      name: "machine_extensions_get",
      description: "The operation to get the extension.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_Get",
      inputSchema: extensionKeySchema,
      handler: (input) =>
        run(extensionKeySchema, input, async (parsed): Promise<MachineExtension> =>
          client.getMachineExtension(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.extensionName
          )
        ),
    },
    {
      name: "machine_extensions_update",
      description: "The operation to update the extension.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_Update",
      inputSchema: machineExtensionUpdateRequestSchema,
      handler: (input) =>
        run(machineExtensionUpdateRequestSchema, input, async (parsed): Promise<MachineExtension> =>
          client.updateMachineExtension(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.extensionName,
            parsed.body
          )
        ),
    },
    {
      name: "machine_extensions_create_or_update",
      description: "The operation to create or update the extension.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_CreateOrUpdate",
      inputSchema: machineExtensionCreateSchema,
      handler: (input) =>
        run(machineExtensionCreateSchema, input, async (parsed): Promise<MachineExtension> =>
          client.createOrUpdateMachineExtension(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.extensionName,
            parsed.body
          )
        ),
    },
    {
      name: "machines_reconnect",
      description: "The operation to reconnect a hybrid machine resource to its identity in Azure.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect",
      operationId: "Machines_Reconnect",
      inputSchema: machineReconnectRequestSchema,
      handler: (input) =>
        run(machineReconnectRequestSchema, input, async (parsed): Promise<Machine> =>
          client.reconnectMachine(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.name,
            parsed.body
          )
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
