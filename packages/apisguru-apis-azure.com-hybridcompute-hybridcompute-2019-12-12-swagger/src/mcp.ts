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

/** Semantic MCP server exposing every operation of the Hybrid Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-12-12-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (default 2019-12-12)");
const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const nameSchema = z.string().min(1).describe("The name of the hybrid machine");
const extensionNameSchema = z.string().min(1).describe("The name of the machine extension");

const scopeShape = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };

const locationDataSchema = z
  .object({
    city: z.string().optional(),
    countryOrRegion: z.string().optional(),
    district: z.string().optional(),
    name: z.string().min(1).max(256),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["SystemAssigned"]).optional(),
  })
  .strict();

const machinePropertiesSchema = z
  .object({
    clientPublicKey: z.string().optional(),
    extensions: z.array(z.record(z.string(), z.unknown())).optional(),
    locationData: locationDataSchema.optional(),
    osProfile: z.object({ computerName: z.string().optional() }).strict().optional(),
    vmId: z.string().optional(),
  })
  .strict()
  .describe("Writable properties of a hybrid machine");

const machineSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string(), z.string()).optional(),
    identity: identitySchema.optional(),
    properties: machinePropertiesSchema.optional(),
  })
  .strict()
  .describe("Describes a hybrid machine");

const machineUpdateSchema = z
  .object({
    tags: z.record(z.string(), z.string()).optional(),
    identity: identitySchema.optional(),
    properties: z
      .object({ locationData: locationDataSchema.optional() })
      .strict()
      .optional()
      .describe("Hybrid Compute Machine properties"),
  })
  .strict()
  .describe("Describes a hybrid machine update");

const machineReconnectSchema = z
  .object({
    properties: z
      .object({
        clientPublicKey: z.string().optional(),
        vmId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Describes a hybrid machine reconnect request");

const extensionPropertiesSchema = z
  .object({
    forceUpdateTag: z.string().optional(),
    publisher: z.string().optional(),
    type: z.string().optional(),
    typeHandlerVersion: z.string().optional(),
    autoUpgradeMinorVersion: z.boolean().optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
    protectedSettings: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .describe("Describes the writable properties of a machine extension");

const machineExtensionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string(), z.string()).optional(),
    properties: extensionPropertiesSchema.optional(),
  })
  .strict()
  .describe("Describes a machine extension");

const machineExtensionUpdateSchema = z
  .object({
    tags: z.record(z.string(), z.string()).optional(),
    properties: extensionPropertiesSchema.optional(),
  })
  .strict()
  .describe("Describes a machine extension update");

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const subscriptionScopeSchema = z.object(scopeShape).strict();
const resourceGroupScopeSchema = z.object({ ...scopeShape, resourceGroupName: resourceGroupNameSchema }).strict();
const machineScopeSchema = z
  .object({ ...scopeShape, resourceGroupName: resourceGroupNameSchema, name: nameSchema })
  .strict();
const machineGetSchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    expand: z.enum(["instanceView"]).optional().describe("The expand expression to apply on the operation"),
  })
  .strict();
const extensionsListSchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    expand: z.string().optional().describe("The expand expression to apply on the operation"),
  })
  .strict();
const extensionScopeSchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    extensionName: extensionNameSchema,
  })
  .strict();

const machineBodySchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    body: machineSchema,
  })
  .strict();
const machineUpdateBodySchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    body: machineUpdateSchema,
  })
  .strict();
const machineReconnectBodySchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    body: machineReconnectSchema,
  })
  .strict();
const extensionBodySchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    extensionName: extensionNameSchema,
    body: machineExtensionSchema,
  })
  .strict();
const extensionUpdateBodySchema = z
  .object({
    ...scopeShape,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    extensionName: extensionNameSchema,
    body: machineExtensionUpdateSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<unknown>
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Gets a list of hybrid compute operations from GET /providers/Microsoft.HybridCompute/operations.",
      method: "GET",
      path: "/providers/Microsoft.HybridCompute/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed) => client.listOperations({ apiVersion: parsed.apiVersion })),
    },
    {
      name: "machines_list_by_subscription",
      description:
        "Lists all the hybrid machines in the specified subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
      operationId: "Machines_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed) =>
          client.listMachinesBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machines_list_by_resource_group",
      description:
        "Lists all the hybrid machines in the specified resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      operationId: "Machines_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed) =>
          client.listMachinesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machines_get",
      description:
        "Retrieves information about the model view or the instance view of a hybrid machine from GET .../machines/{name}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Get",
      inputSchema: machineGetSchema,
      handler: (input) =>
        run(machineGetSchema, input, async (parsed) =>
          client.getMachine({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "machines_create_or_update",
      description:
        "The operation to create or update a hybrid machine resource identity in Azure from PUT .../machines/{name}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_CreateOrUpdate",
      inputSchema: machineBodySchema,
      handler: (input) =>
        run(machineBodySchema, input, async (parsed) =>
          client.createOrUpdateMachine({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "machines_update",
      description: "The operation to update a hybrid machine from PATCH .../machines/{name}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Update",
      inputSchema: machineUpdateBodySchema,
      handler: (input) =>
        run(machineUpdateBodySchema, input, async (parsed) =>
          client.updateMachine({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "machines_delete",
      description:
        "The operation to remove a hybrid machine identity in Azure from DELETE .../machines/{name}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      operationId: "Machines_Delete",
      inputSchema: machineScopeSchema,
      handler: (input) =>
        run(machineScopeSchema, input, async (parsed) => {
          await client.deleteMachine({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, operationId: "Machines_Delete" };
        }),
    },
    {
      name: "machines_reconnect",
      description:
        "The operation to reconnect a hybrid machine resource to its identity in Azure from POST .../machines/{name}/reconnect.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect",
      operationId: "Machines_Reconnect",
      inputSchema: machineReconnectBodySchema,
      handler: (input) =>
        run(machineReconnectBodySchema, input, async (parsed) =>
          client.reconnectMachine({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "machine_extensions_list",
      description:
        "The operation to get all extensions of a non-Azure machine from GET .../machines/{name}/extensions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions",
      operationId: "MachineExtensions_List",
      inputSchema: extensionsListSchema,
      handler: (input) =>
        run(extensionsListSchema, input, async (parsed) =>
          client.listMachineExtensions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "machine_extensions_get",
      description: "The operation to get the extension from GET .../machines/{name}/extensions/{extensionName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_Get",
      inputSchema: extensionScopeSchema,
      handler: (input) =>
        run(extensionScopeSchema, input, async (parsed) =>
          client.getMachineExtension({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            extensionName: parsed.extensionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_extensions_create_or_update",
      description:
        "The operation to create or update the extension from PUT .../machines/{name}/extensions/{extensionName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_CreateOrUpdate",
      inputSchema: extensionBodySchema,
      handler: (input) =>
        run(extensionBodySchema, input, async (parsed) =>
          client.createOrUpdateMachineExtension({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            extensionName: parsed.extensionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "machine_extensions_update",
      description:
        "The operation to update the extension from PATCH .../machines/{name}/extensions/{extensionName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_Update",
      inputSchema: extensionUpdateBodySchema,
      handler: (input) =>
        run(extensionUpdateBodySchema, input, async (parsed) =>
          client.updateMachineExtension({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            extensionName: parsed.extensionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "machine_extensions_delete",
      description:
        "The operation to delete the extension from DELETE .../machines/{name}/extensions/{extensionName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      operationId: "MachineExtensions_Delete",
      inputSchema: extensionScopeSchema,
      handler: (input) =>
        run(extensionScopeSchema, input, async (parsed) => {
          await client.deleteMachineExtension({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            extensionName: parsed.extensionName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, operationId: "MachineExtensions_Delete" };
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
