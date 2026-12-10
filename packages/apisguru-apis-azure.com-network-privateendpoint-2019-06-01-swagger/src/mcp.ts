import { z } from "zod";
import {
  ApiError,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-privateendpoint-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const AVAILABLE_TYPES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes";
const AVAILABLE_TYPES_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes";
const ENDPOINTS_BY_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints";
const ENDPOINTS_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints";
const ENDPOINT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const locationSchema = z.string().min(1).describe("The location of the domain name");

const privateEndpointNameSchema = z.string().min(1).describe("The name of the private endpoint");

const connectionStateSchema = z
  .object({
    actionsRequired: z.string().optional(),
    description: z.string().optional(),
    status: z.string().optional(),
  })
  .strict();

const connectionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        groupIds: z.array(z.string()).optional(),
        privateLinkServiceConnectionState: connectionStateSchema.optional(),
        privateLinkServiceId: z.string().optional(),
        requestMessage: z.string().max(140).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subnetSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const privateEndpointSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        manualPrivateLinkServiceConnections: z.array(connectionSchema).optional(),
        privateLinkServiceConnections: z.array(connectionSchema).optional(),
        subnet: subnetSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const availableTypesListSchema = z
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

const endpointsBySubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointsByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
    body: privateEndpointSchema.describe("Parameters supplied to the create or update private endpoint operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateEndpointName: privateEndpointNameSchema,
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
        "Returns all of the resource types that can be linked to a Private Endpoint in this subscription in this " +
        `region from GET ${AVAILABLE_TYPES_PATH}.`,
      method: "GET",
      path: AVAILABLE_TYPES_PATH,
      operationId: "AvailablePrivateEndpointTypes_List",
      inputSchema: availableTypesListSchema,
      handler: (input) =>
        run(
          availableTypesListSchema,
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
        "Gets all private endpoints in a subscription from GET " + `${ENDPOINTS_BY_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: ENDPOINTS_BY_SUBSCRIPTION_PATH,
      operationId: "PrivateEndpoints_ListBySubscription",
      inputSchema: endpointsBySubscriptionSchema,
      handler: (input) =>
        run(
          endpointsBySubscriptionSchema,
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
        "Returns all of the resource types that can be linked to a Private Endpoint in this subscription in this " +
        `region, scoped to a resource group, from GET ${AVAILABLE_TYPES_BY_RG_PATH}.`,
      method: "GET",
      path: AVAILABLE_TYPES_BY_RG_PATH,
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
      description: "Gets all private endpoints in a resource group from GET " + `${ENDPOINTS_BY_RG_PATH}.`,
      method: "GET",
      path: ENDPOINTS_BY_RG_PATH,
      operationId: "PrivateEndpoints_List",
      inputSchema: endpointsByResourceGroupSchema,
      handler: (input) =>
        run(
          endpointsByResourceGroupSchema,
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
      description: "Gets the specified private endpoint by resource group from GET " + `${ENDPOINT_PATH}.`,
      method: "GET",
      path: ENDPOINT_PATH,
      operationId: "PrivateEndpoints_Get",
      inputSchema: endpointGetSchema,
      handler: (input) =>
        run(
          endpointGetSchema,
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
        "Creates or updates a private endpoint in the specified resource group from PUT " + `${ENDPOINT_PATH}.`,
      method: "PUT",
      path: ENDPOINT_PATH,
      operationId: "PrivateEndpoints_CreateOrUpdate",
      inputSchema: endpointCreateOrUpdateSchema,
      handler: (input) =>
        run(
          endpointCreateOrUpdateSchema,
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
      description: "Deletes the specified private endpoint from DELETE " + `${ENDPOINT_PATH}.`,
      method: "DELETE",
      path: ENDPOINT_PATH,
      operationId: "PrivateEndpoints_Delete",
      inputSchema: endpointDeleteSchema,
      handler: (input) =>
        run(
          endpointDeleteSchema,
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
