import { z } from "zod";
import {
  ApiError,
  ENDPOINT_PATHS,
  OrchidClient,
  type AvailablePrivateEndpointTypesResult,
  type ClientOptions,
  type PrivateEndpoint,
  type PrivateEndpointListResult,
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

/** Semantic MCP server exposing every operation of the Private Endpoints RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-privateendpoint-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const locationSchema = z.string().min(1).describe("The location of the domain name");

const privateEndpointNameSchema = z.string().min(1).describe("The name of the private endpoint");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .describe("Reference to another subresource");

const connectionStateSchema = z
  .object({
    actionsRequired: z.string().optional().describe("Actions required by the consumer"),
    description: z.string().optional().describe("The reason for approval/rejection of the connection"),
    status: z.string().optional().describe("Approved, Rejected or Removed by the owner of the service"),
  })
  .describe("A collection of information about the state of the connection");

const privateLinkServiceConnectionPropertiesSchema = z.object({
  groupIds: z.array(z.string()).optional().describe("The ID(s) of the group(s) obtained from the remote resource"),
  privateLinkServiceConnectionState: connectionStateSchema.optional(),
  privateLinkServiceId: z.string().optional().describe("The resource id of private link service"),
  provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
  requestMessage: z.string().optional().describe("A message passed to the owner of the remote resource"),
});

const privateLinkServiceConnectionSchema = z.object({
  id: z.string().optional(),
  etag: z.string().optional(),
  name: z.string().optional(),
  properties: privateLinkServiceConnectionPropertiesSchema.optional(),
  type: z.string().optional(),
});

const privateEndpointBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional(),
    properties: z
      .object({
        manualPrivateLinkServiceConnections: z.array(privateLinkServiceConnectionSchema).optional(),
        networkInterfaces: z.array(subResourceSchema).optional(),
        privateLinkServiceConnections: z.array(privateLinkServiceConnectionSchema).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        subnet: subResourceSchema.optional(),
      })
      .optional(),
  })
  .describe("The private endpoint resource to create or update");

const availableTypesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const availableTypesByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listBySubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointIdentitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    body: privateEndpointBodySchema,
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
      name: "available_private_endpoint_types_list",
      description:
        "Returns all of the resource types that can be linked to a Private Endpoint in this subscription in this region from GET " +
        `${ENDPOINT_PATHS.availablePrivateEndpointTypesList}.`,
      method: "GET",
      path: ENDPOINT_PATHS.availablePrivateEndpointTypesList,
      operationId: "AvailablePrivateEndpointTypes_List",
      inputSchema: availableTypesSchema,
      handler: (input) =>
        run(
          availableTypesSchema,
          input,
          async (parsed): Promise<AvailablePrivateEndpointTypesResult> =>
            client.availablePrivateEndpointTypesList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoints_list_by_subscription",
      description:
        "Gets all private endpoints in a subscription from GET " +
        `${ENDPOINT_PATHS.privateEndpointsListBySubscription}.`,
      method: "GET",
      path: ENDPOINT_PATHS.privateEndpointsListBySubscription,
      operationId: "PrivateEndpoints_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<PrivateEndpointListResult> =>
            client.privateEndpointsListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "available_private_endpoint_types_list_by_resource_group",
      description:
        "Returns all of the resource types that can be linked to a Private Endpoint in this subscription in this region from GET " +
        `${ENDPOINT_PATHS.availablePrivateEndpointTypesListByResourceGroup}.`,
      method: "GET",
      path: ENDPOINT_PATHS.availablePrivateEndpointTypesListByResourceGroup,
      operationId: "AvailablePrivateEndpointTypes_ListByResourceGroup",
      inputSchema: availableTypesByResourceGroupSchema,
      handler: (input) =>
        run(
          availableTypesByResourceGroupSchema,
          input,
          async (parsed): Promise<AvailablePrivateEndpointTypesResult> =>
            client.availablePrivateEndpointTypesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoints_list",
      description:
        "Gets all private endpoints in a resource group from GET " + `${ENDPOINT_PATHS.privateEndpointsList}.`,
      method: "GET",
      path: ENDPOINT_PATHS.privateEndpointsList,
      operationId: "PrivateEndpoints_List",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<PrivateEndpointListResult> =>
            client.privateEndpointsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoints_get",
      description:
        "Gets the specified private endpoint by resource group from GET " + `${ENDPOINT_PATHS.privateEndpointsGet}.`,
      method: "GET",
      path: ENDPOINT_PATHS.privateEndpointsGet,
      operationId: "PrivateEndpoints_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<PrivateEndpoint> =>
            client.privateEndpointsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              privateEndpointName: parsed.privateEndpointName,
              expand: parsed.expand,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoints_create_or_update",
      description:
        "Creates or updates a private endpoint in the specified resource group from PUT " +
        `${ENDPOINT_PATHS.privateEndpointsCreateOrUpdate}.`,
      method: "PUT",
      path: ENDPOINT_PATHS.privateEndpointsCreateOrUpdate,
      operationId: "PrivateEndpoints_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PrivateEndpoint> =>
            client.privateEndpointsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              privateEndpointName: parsed.privateEndpointName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoints_delete",
      description:
        "Deletes the specified private endpoint from DELETE " + `${ENDPOINT_PATHS.privateEndpointsDelete}.`,
      method: "DELETE",
      path: ENDPOINT_PATHS.privateEndpointsDelete,
      operationId: "PrivateEndpoints_Delete",
      inputSchema: endpointIdentitySchema,
      handler: (input) =>
        run(
          endpointIdentitySchema,
          input,
          async (parsed): Promise<undefined> =>
            client.privateEndpointsDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              privateEndpointName: parsed.privateEndpointName,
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
