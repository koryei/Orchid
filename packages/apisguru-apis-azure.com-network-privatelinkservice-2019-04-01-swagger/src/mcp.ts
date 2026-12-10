import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutoApprovedPrivateLinkServicesResult,
  type CheckPrivateLinkServiceVisibilityRequest,
  type PrivateEndpointConnection,
  type PrivateLinkService,
  type PrivateLinkServiceListResult,
  type PrivateLinkServiceVisibility,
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

/** Semantic MCP server exposing every operation of the Azure Private Link Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-privatelinkservice-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const NETWORK = "/providers/Microsoft.Network";
const LOCATION = `${NETWORK}/locations/{location}`;
const PRIVATE_LINK_SERVICES = `${NETWORK}/privateLinkServices`;
const AUTO_APPROVED_PATH = `${LOCATION}/autoApprovedPrivateLinkServices`;
const VISIBILITY_PATH = `${LOCATION}/checkPrivateLinkServiceVisibility`;
const SERVICE_PATH = `${PRIVATE_LINK_SERVICES}/{serviceName}`;
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/{peConnectionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const locationSchema = z.string().min(1).describe("The location of the domain name");

const serviceNameSchema = z.string().min(1).describe("The name of the private link service");

const peConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the private end point connection");

const visibilityRequestBodySchema = z
  .object({
    privateLinkServiceAlias: z
      .string()
      .optional()
      .describe("The alias of the private link service"),
  })
  .strict()
  .describe("The request body of CheckPrivateLinkService API call");

const privateLinkServiceBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        fqdns: z.array(z.string()).optional(),
        autoApproval: z.object({ subscriptions: z.array(z.string()).optional() }).optional(),
        visibility: z.object({ subscriptions: z.array(z.string()).optional() }).optional(),
        ipConfigurations: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              properties: z
                .object({
                  primary: z.boolean().optional(),
                  privateIPAddress: z.string().optional(),
                  privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
                  privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                  subnet: z.object({ id: z.string().optional() }).optional(),
                })
                .optional(),
            })
          )
          .optional(),
        loadBalancerFrontendIpConfigurations: z
          .array(z.object({ id: z.string().optional() }))
          .optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update private link service operation");

const privateEndpointConnectionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateLinkServiceConnectionState: z
          .object({
            status: z.string().optional(),
            description: z.string().optional(),
            actionsRequired: z.string().optional(),
          })
          .optional(),
        privateEndpoint: z.object({ id: z.string().optional() }).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to approve or reject the private end point connection");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const locationSchemaObj = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const visibilitySchema = locationSchemaObj
  .extend({ body: visibilityRequestBodySchema })
  .strict();

const visibilityByResourceGroupSchema = resourceGroupLocationSchema
  .extend({ body: visibilityRequestBodySchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceSchema = resourceGroupSchema
  .extend({ serviceName: serviceNameSchema })
  .strict();

const getSchema = serviceSchema
  .extend({ $expand: z.string().optional().describe("Expands referenced resources") })
  .strict();

const createOrUpdateSchema = serviceSchema
  .extend({ body: privateLinkServiceBodySchema })
  .strict();

const connectionSchema = serviceSchema
  .extend({ peConnectionName: peConnectionNameSchema })
  .strict();

const updateConnectionSchema = connectionSchema
  .extend({ body: privateEndpointConnectionBodySchema })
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
      name: "list_auto_approved_private_link_services",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approval in this subscription in this region from GET " +
        `${SUBSCRIPTION}${AUTO_APPROVED_PATH}.`,
      method: "GET",
      path: `${SUBSCRIPTION}${AUTO_APPROVED_PATH}`,
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
      inputSchema: locationSchemaObj,
      handler: (input) =>
        run(locationSchemaObj, input, async (parsed): Promise<AutoApprovedPrivateLinkServicesResult> =>
          client.listAutoApprovedPrivateLinkServices({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "check_private_link_service_visibility",
      description:
        "Checks whether the subscription is visible to private link service from POST " +
        `${SUBSCRIPTION}${VISIBILITY_PATH}.`,
      method: "POST",
      path: `${SUBSCRIPTION}${VISIBILITY_PATH}`,
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
      inputSchema: visibilitySchema,
      handler: (input) =>
        run(visibilitySchema, input, async (parsed): Promise<PrivateLinkServiceVisibility> =>
          client.checkPrivateLinkServiceVisibility(
            {
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as CheckPrivateLinkServiceVisibilityRequest
          )
        ),
    },
    {
      name: "list_private_link_services_by_subscription",
      description: `Gets all private link services in a subscription from GET ${SUBSCRIPTION}${PRIVATE_LINK_SERVICES}.`,
      method: "GET",
      path: `${SUBSCRIPTION}${PRIVATE_LINK_SERVICES}`,
      operationId: "PrivateLinkServices_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PrivateLinkServiceListResult> =>
          client.listBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_auto_approved_private_link_services_by_resource_group",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approval in this resource group in this region from GET " +
        `${RESOURCE_GROUP}${AUTO_APPROVED_PATH}.`,
      method: "GET",
      path: `${RESOURCE_GROUP}${AUTO_APPROVED_PATH}`,
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
      inputSchema: resourceGroupLocationSchema,
      handler: (input) =>
        run(
          resourceGroupLocationSchema,
          input,
          async (parsed): Promise<AutoApprovedPrivateLinkServicesResult> =>
            client.listAutoApprovedPrivateLinkServicesByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "check_private_link_service_visibility_by_resource_group",
      description:
        "Checks whether the subscription is visible to private link service in a resource group from POST " +
        `${RESOURCE_GROUP}${VISIBILITY_PATH}.`,
      method: "POST",
      path: `${RESOURCE_GROUP}${VISIBILITY_PATH}`,
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
      inputSchema: visibilityByResourceGroupSchema,
      handler: (input) =>
        run(
          visibilityByResourceGroupSchema,
          input,
          async (parsed): Promise<PrivateLinkServiceVisibility> =>
            client.checkPrivateLinkServiceVisibilityByResourceGroup(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                location: parsed.location,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as CheckPrivateLinkServiceVisibilityRequest
            )
        ),
    },
    {
      name: "list_private_link_services",
      description: `Gets all private link services in a resource group from GET ${RESOURCE_GROUP}${PRIVATE_LINK_SERVICES}.`,
      method: "GET",
      path: `${RESOURCE_GROUP}${PRIVATE_LINK_SERVICES}`,
      operationId: "PrivateLinkServices_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PrivateLinkServiceListResult> =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_private_link_service",
      description: `Gets the specified private link service by resource group from GET ${RESOURCE_GROUP}${SERVICE_PATH}.`,
      method: "GET",
      path: `${RESOURCE_GROUP}${SERVICE_PATH}`,
      operationId: "PrivateLinkServices_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PrivateLinkService> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            $expand: parsed.$expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "create_or_update_private_link_service",
      description: `Creates or updates a private link service in the specified resource group from PUT ${RESOURCE_GROUP}${SERVICE_PATH}.`,
      method: "PUT",
      path: `${RESOURCE_GROUP}${SERVICE_PATH}`,
      operationId: "PrivateLinkServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PrivateLinkService> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as PrivateLinkService
          )
        ),
    },
    {
      name: "delete_private_link_service",
      description: `Deletes the specified private link service from DELETE ${RESOURCE_GROUP}${SERVICE_PATH}.`,
      method: "DELETE",
      path: `${RESOURCE_GROUP}${SERVICE_PATH}`,
      operationId: "PrivateLinkServices_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PrivateLinkService | undefined> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_private_endpoint_connection",
      description:
        "Approve or reject a private end point connection for a private link service in a subscription from PUT " +
        `${RESOURCE_GROUP}${CONNECTION_PATH}.`,
      method: "PUT",
      path: `${RESOURCE_GROUP}${CONNECTION_PATH}`,
      operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
      inputSchema: updateConnectionSchema,
      handler: (input) =>
        run(
          updateConnectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.updatePrivateEndpointConnection(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                peConnectionName: parsed.peConnectionName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as PrivateEndpointConnection
            )
        ),
    },
    {
      name: "delete_private_endpoint_connection",
      description:
        "Delete a private end point connection for a private link service in a subscription from DELETE " +
        `${RESOURCE_GROUP}${CONNECTION_PATH}.`,
      method: "DELETE",
      path: `${RESOURCE_GROUP}${CONNECTION_PATH}`,
      operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection | undefined> =>
          client.deletePrivateEndpointConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            peConnectionName: parsed.peConnectionName,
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
