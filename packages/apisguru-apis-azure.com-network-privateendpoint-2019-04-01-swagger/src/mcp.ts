import { z } from "zod";
import {
  ApiError,
  type AvailablePrivateEndpointTypesResult,
  type PrivateEndpoint,
  type PrivateEndpointListResult,
  PrivateEndpointsClient,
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

/** Semantic MCP server exposing every operation of the Azure Private Endpoints API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-privateendpoint-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const locationSchema = z.string().min(1).describe("The location of the domain name.");
const privateEndpointNameSchema = z.string().min(1).describe("The name of the private endpoint.");

const subResourceSchema: z.ZodType<{
  id?: string;
}> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const connectionStateSchema = z
  .object({
    actionsRequired: z
      .string()
      .optional()
      .describe("A message indicating whether provider changes require consumer updates."),
    description: z.string().optional().describe("The reason for approval/rejection of the connection."),
    status: z.string().optional().describe("Whether the connection has been Approved/Rejected/Removed."),
  })
  .strict();

const serviceConnectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string that changes on update."),
    name: z.string().optional().describe("The name of the resource within the resource group."),
    type: z.string().optional().describe("The resource type."),
    properties: z
      .object({
        groupIds: z
          .array(z.string())
          .optional()
          .describe("The IDs of the groups obtained from the remote resource."),
        privateLinkServiceConnectionState: connectionStateSchema.optional(),
        privateLinkServiceId: z.string().optional().describe("The resource id of private link service."),
        provisioningState: z.string().optional().describe("The current provisioning state."),
        requestMessage: z
          .string()
          .max(140)
          .optional()
          .describe("A message passed to the owner of the remote resource."),
      })
      .strict()
      .optional(),
  })
  .strict();

const privateEndpointSchema: z.ZodType<PrivateEndpoint> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes on update."),
    properties: z
      .object({
        manualPrivateLinkServiceConnections: z.array(serviceConnectionSchema).optional(),
        networkInterfaces: z.array(subResourceSchema).optional(),
        privateLinkServiceConnections: z.array(serviceConnectionSchema).optional(),
        provisioningState: z.string().optional().describe("The current provisioning state."),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listAvailableTypesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
  })
  .strict();

const listAvailableTypesByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const privateEndpointKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
  })
  .strict();

const getPrivateEndpointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createPrivateEndpointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    body: privateEndpointSchema.describe("Parameters supplied to the create or update private endpoint."),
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
export function createMcpTools(client: PrivateEndpointsClient): readonly McpTool[] {
  return [
    {
      name: "available_private_endpoint_types_list",
      description:
        "Returns all of the resource types that can be linked to a Private Endpoint in this subscription in this region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
      operationId: "AvailablePrivateEndpointTypes_List",
      inputSchema: listAvailableTypesSchema,
      handler: (input) =>
        run(
          listAvailableTypesSchema,
          input,
          async (parsed): Promise<AvailablePrivateEndpointTypesResult> =>
            client.listAvailablePrivateEndpointTypes(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "private_endpoints_list_by_subscription",
      description: "Gets all private endpoints in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints",
      operationId: "PrivateEndpoints_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<PrivateEndpointListResult> =>
            client.listPrivateEndpointsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "available_private_endpoint_types_list_by_resource_group",
      description:
        "Returns all of the resource types that can be linked to a Private Endpoint in this subscription in this region, scoped to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
      operationId: "AvailablePrivateEndpointTypes_ListByResourceGroup",
      inputSchema: listAvailableTypesByResourceGroupSchema,
      handler: (input) =>
        run(
          listAvailableTypesByResourceGroupSchema,
          input,
          async (parsed): Promise<AvailablePrivateEndpointTypesResult> =>
            client.listAvailablePrivateEndpointTypesByResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.location
            )
        ),
    },
    {
      name: "private_endpoints_list",
      description: "Gets all private endpoints in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints",
      operationId: "PrivateEndpoints_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<PrivateEndpointListResult> =>
            client.listPrivateEndpoints(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "private_endpoints_delete",
      description: "Deletes the specified private endpoint.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      operationId: "PrivateEndpoints_Delete",
      inputSchema: privateEndpointKeySchema,
      handler: (input) =>
        run(privateEndpointKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePrivateEndpoint(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.privateEndpointName
          );
          return null;
        }),
    },
    {
      name: "private_endpoints_get",
      description: "Gets the specified private endpoint by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      operationId: "PrivateEndpoints_Get",
      inputSchema: getPrivateEndpointSchema,
      handler: (input) =>
        run(
          getPrivateEndpointSchema,
          input,
          async (parsed): Promise<PrivateEndpoint> =>
            client.getPrivateEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateEndpointName,
              parsed.expand
            )
        ),
    },
    {
      name: "private_endpoints_create_or_update",
      description: "Creates or updates a private endpoint in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      operationId: "PrivateEndpoints_CreateOrUpdate",
      inputSchema: createPrivateEndpointSchema,
      handler: (input) =>
        run(
          createPrivateEndpointSchema,
          input,
          async (parsed): Promise<PrivateEndpoint> =>
            client.createOrUpdatePrivateEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateEndpointName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PrivateEndpointsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PrivateEndpointsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PrivateEndpointsClient());
