import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Front Door API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription credentials identifier");
const resourceGroupName = z.string().min(1).max(80).describe("Name of the resource group within the subscription");
const frontDoorName = z.string().min(5).max(64).describe("Globally unique Front Door name");
const frontendEndpointName = z.string().min(1).max(255).describe("Frontend endpoint name unique within the Front Door");
const nameAvailabilityType = z
  .enum(["Microsoft.Network/frontDoors", "Microsoft.Network/frontDoors/frontendEndpoints"])
  .describe("Type of Front Door resource being checked");

const nameAvailabilitySchema = z
  .object({
    name: z.string().min(1).describe("The resource name to validate"),
    type: nameAvailabilityType,
  })
  .strict();

const nameAvailabilityWithSubscriptionSchema = nameAvailabilitySchema
  .extend({ subscriptionId })
  .strict();

const frontDoorPathSchema = z.object({ subscriptionId, resourceGroupName, frontDoorName }).strict();

const frontendEndpointPathSchema = frontDoorPathSchema.extend({ frontendEndpointName }).strict();

const listBySubscriptionSchema = z.object({ subscriptionId }).strict();

const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const anythingObject = z.record(z.string(), z.unknown());

const frontDoorBodySchema = frontDoorPathSchema
  .extend({ body: anythingObject.describe("Front Door properties needed to create a new Front Door") })
  .strict();

const enableHttpsSchema = frontendEndpointPathSchema
  .extend({ body: anythingObject.describe("The configuration specifying how to enable HTTPS") })
  .strict();

const purgeSchema = frontDoorPathSchema
  .extend({
    body: z
      .object({
        contentPaths: z.array(z.string()).min(1).describe("The path to the content to be purged"),
      })
      .passthrough()
      .describe("Parameters required for content purge"),
  })
  .strict();

const validateCustomDomainSchema = frontDoorPathSchema
  .extend({
    body: z
      .object({ hostName: z.string().min(1).describe("The host name of the custom domain") })
      .passthrough()
      .describe("Custom domain to be validated"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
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

function asObject(value: unknown): JsonObject {
  return value as JsonObject;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "check_front_door_name_availability",
      description: "Check the availability of a Front Door resource name.",
      method: "POST",
      path: "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      operationId: "CheckFrontDoorNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(nameAvailabilitySchema, input, async (p) =>
          client.checkFrontDoorNameAvailability({ name: p.name, type: p.type })
        ),
    },
    {
      name: "check_front_door_name_availability_with_subscription",
      description: "Check the availability of a Front Door subdomain within a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
      inputSchema: nameAvailabilityWithSubscriptionSchema,
      handler: (input) =>
        run(nameAvailabilityWithSubscriptionSchema, input, async (p) =>
          client.checkFrontDoorNameAvailabilityWithSubscription({ name: p.name, type: p.type }, p.subscriptionId)
        ),
    },
    {
      name: "front_doors_list",
      description: "List all of the Front Doors within an Azure subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors",
      operationId: "FrontDoors_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) => run(listBySubscriptionSchema, input, async (p) => client.listFrontDoors(p.subscriptionId)),
    },
    {
      name: "front_doors_list_by_resource_group",
      description: "List all of the Front Doors within a resource group under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors",
      operationId: "FrontDoors_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (p) =>
          client.listFrontDoorsByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "front_doors_delete",
      description: "Delete an existing Front Door with the specified parameters.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_Delete",
      inputSchema: frontDoorPathSchema,
      handler: (input) => run(frontDoorPathSchema, input, async (p) => client.deleteFrontDoor(p)),
    },
    {
      name: "front_doors_get",
      description: "Get a Front Door with the specified name under a subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_Get",
      inputSchema: frontDoorPathSchema,
      handler: (input) => run(frontDoorPathSchema, input, async (p) => client.getFrontDoor(p)),
    },
    {
      name: "front_doors_create_or_update",
      description: "Create a new Front Door with a Front Door name under the specified subscription and resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_CreateOrUpdate",
      inputSchema: frontDoorBodySchema,
      handler: (input) =>
        run(frontDoorBodySchema, input, async (p) =>
          client.createOrUpdateFrontDoor(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, frontDoorName: p.frontDoorName },
            asObject(p.body)
          )
        ),
    },
    {
      name: "frontend_endpoints_list_by_front_door",
      description: "List all of the frontend endpoints within a Front Door.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints",
      operationId: "FrontendEndpoints_ListByFrontDoor",
      inputSchema: frontDoorPathSchema,
      handler: (input) => run(frontDoorPathSchema, input, async (p) => client.listFrontendEndpoints(p)),
    },
    {
      name: "frontend_endpoints_get",
      description: "Get a frontend endpoint with the specified name within the specified Front Door.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}",
      operationId: "FrontendEndpoints_Get",
      inputSchema: frontendEndpointPathSchema,
      handler: (input) => run(frontendEndpointPathSchema, input, async (p) => client.getFrontendEndpoint(p)),
    },
    {
      name: "frontend_endpoints_disable_https",
      description: "Disable a frontend endpoint for HTTPS traffic.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps",
      operationId: "FrontendEndpoints_DisableHttps",
      inputSchema: frontendEndpointPathSchema,
      handler: (input) => run(frontendEndpointPathSchema, input, async (p) => client.disableHttps(p)),
    },
    {
      name: "frontend_endpoints_enable_https",
      description: "Enable a frontend endpoint for HTTPS traffic.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps",
      operationId: "FrontendEndpoints_EnableHttps",
      inputSchema: enableHttpsSchema,
      handler: (input) =>
        run(enableHttpsSchema, input, async (p) =>
          client.enableHttps(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              frontDoorName: p.frontDoorName,
              frontendEndpointName: p.frontendEndpointName,
            },
            asObject(p.body)
          )
        ),
    },
    {
      name: "endpoints_purge_content",
      description: "Remove content from a Front Door.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge",
      operationId: "Endpoints_PurgeContent",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, async (p) =>
          client.purgeContent(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, frontDoorName: p.frontDoorName },
            asObject(p.body)
          )
        ),
    },
    {
      name: "front_doors_validate_custom_domain",
      description: "Validate the custom domain mapping to ensure it maps to the correct Front Door endpoint in DNS.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain",
      operationId: "FrontDoors_ValidateCustomDomain",
      inputSchema: validateCustomDomainSchema,
      handler: (input) =>
        run(validateCustomDomainSchema, input, async (p) =>
          client.validateCustomDomain(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, frontDoorName: p.frontDoorName },
            asObject(p.body)
          )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
