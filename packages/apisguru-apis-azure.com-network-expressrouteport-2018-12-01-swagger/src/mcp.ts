import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ExpressRouteLink,
  type ExpressRouteLinkListResult,
  type ExpressRoutePort,
  type ExpressRoutePortListResult,
  type ExpressRoutePortsLocation,
  type ExpressRoutePortsLocationListResult,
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

/** Semantic MCP server exposing every operation of the ExpressRoutePort API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const expressRoutePortNameSchema = z.string().min(1).describe("The name of the ExpressRoutePort resource");
const linkNameSchema = z.string().min(1).describe("The name of the ExpressRouteLink resource");
const locationNameSchema = z
  .string()
  .min(1)
  .describe("Name of the requested ExpressRoutePort peering location");
const tagsSchema = z
  .record(z.string(), z.string())
  .describe("Resource tags to set on the ExpressRoutePort");
const expressRoutePortBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    properties: z.record(z.string(), z.unknown()).optional().describe("ExpressRoutePort properties"),
  })
  .describe("ExpressRoutePort resource definition");

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();
const portSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
  })
  .strict();
const linkSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    linkName: linkNameSchema,
  })
  .strict();
const locationSchema = z
  .object({ subscriptionId: subscriptionIdSchema, locationName: locationNameSchema })
  .strict();
const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    tags: tagsSchema,
  })
  .strict();
const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    body: expressRoutePortBodySchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_ports_list",
      description:
        "List all the ExpressRoutePort resources in the specified subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<ExpressRoutePortListResult> =>
          client.listExpressRoutePorts({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "express_route_ports_locations_list",
      description:
        "Retrieve all ExpressRoutePort peering locations (without per-location bandwidths) from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      operationId: "ExpressRoutePortsLocations_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<ExpressRoutePortsLocationListResult> =>
          client.listExpressRoutePortsLocations({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "express_route_ports_locations_get",
      description:
        "Retrieve a single ExpressRoutePort peering location including its available bandwidths from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      operationId: "ExpressRoutePortsLocations_Get",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, (parsed): Promise<ExpressRoutePortsLocation> =>
          client.getExpressRoutePortsLocation({
            subscriptionId: parsed.subscriptionId,
            locationName: parsed.locationName,
          })
        ),
    },
    {
      name: "express_route_ports_list_by_resource_group",
      description:
        "List all the ExpressRoutePort resources in the specified resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<ExpressRoutePortListResult> =>
          client.listExpressRoutePortsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "express_route_ports_delete",
      description:
        "Delete the specified ExpressRoutePort resource via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, async (parsed): Promise<void> =>
          client.deleteExpressRoutePort({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRoutePortName: parsed.expressRoutePortName,
          })
        ),
    },
    {
      name: "express_route_ports_get",
      description:
        "Retrieve the requested ExpressRoutePort resource via GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, (parsed): Promise<ExpressRoutePort> =>
          client.getExpressRoutePort({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRoutePortName: parsed.expressRoutePortName,
          })
        ),
    },
    {
      name: "express_route_ports_update_tags",
      description:
        "Update ExpressRoutePort tags via PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed): Promise<ExpressRoutePort> =>
          client.updateExpressRoutePortTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "express_route_ports_create_or_update",
      description:
        "Create or update the specified ExpressRoutePort resource via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed): Promise<ExpressRoutePort> =>
          client.createOrUpdateExpressRoutePort(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_links_list",
      description:
        "Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort resource from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      operationId: "ExpressRouteLinks_List",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, (parsed): Promise<ExpressRouteLinkListResult> =>
          client.listExpressRouteLinks({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRoutePortName: parsed.expressRoutePortName,
          })
        ),
    },
    {
      name: "express_route_links_get",
      description:
        "Retrieve the specified ExpressRouteLink resource from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
      operationId: "ExpressRouteLinks_Get",
      inputSchema: linkSchema,
      handler: (input) =>
        run(linkSchema, input, (parsed): Promise<ExpressRouteLink> =>
          client.getExpressRouteLink({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRoutePortName: parsed.expressRoutePortName,
            linkName: parsed.linkName,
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
