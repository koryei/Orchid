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
  type TagsObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const expressRoutePortName = z.string().min(1).describe("The name of the ExpressRoutePort resource.");
const linkName = z.string().min(1).describe("The name of the ExpressRouteLink resource.");
const locationName = z.string().min(1).describe("Name of the requested ExpressRoutePort peering location.");

const tagsSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .describe("Tags object for patch operations.");

const portBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z
      .object({
        bandwidthInGbps: z.number().optional().describe("Bandwidth of procured ports in Gbps."),
        encapsulation: z.enum(["Dot1Q", "QinQ"]).optional().describe("Encapsulation method on physical ports."),
        peeringLocation: z
          .string()
          .optional()
          .describe("The peering location the ExpressRoutePort is mapped to physically."),
        links: z.array(z.record(z.unknown())).optional().describe("The set of physical links of the port."),
        resourceGuid: z.string().optional().describe("The resource GUID of the ExpressRoutePort resource."),
      })
      .optional()
      .describe("Properties specific to ExpressRoutePort resources."),
  })
  .describe("ExpressRoutePort resource definition.");

const listPortsSchema = z.object({ subscriptionId }).strict();
const listLocationsSchema = z.object({ subscriptionId }).strict();
const getLocationSchema = z.object({ subscriptionId, locationName }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const portTargetSchema = z.object({ subscriptionId, resourceGroupName, expressRoutePortName }).strict();
const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, expressRoutePortName, parameters: tagsSchema })
  .strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, expressRoutePortName, parameters: portBodySchema })
  .strict();
const linkTargetSchema = z
  .object({ subscriptionId, resourceGroupName, expressRoutePortName, linkName })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "null" : JSON.stringify(data);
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
      description: "List all the ExpressRoutePort resources in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_List",
      inputSchema: listPortsSchema,
      handler: (input) =>
        run(listPortsSchema, input, async (parsed): Promise<ExpressRoutePortListResult> =>
          client.listExpressRoutePorts(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_ports_locations_list",
      description: "Retrieve all ExpressRoutePort peering locations without their available bandwidths.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      operationId: "ExpressRoutePortsLocations_List",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ExpressRoutePortsLocationListResult> =>
          client.listExpressRoutePortsLocations(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_ports_locations_get",
      description: "Retrieve a single ExpressRoutePort peering location including its available bandwidths.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      operationId: "ExpressRoutePortsLocations_Get",
      inputSchema: getLocationSchema,
      handler: (input) =>
        run(getLocationSchema, input, async (parsed): Promise<ExpressRoutePortsLocation> =>
          client.getExpressRoutePortsLocation(parsed.subscriptionId, parsed.locationName)
        ),
    },
    {
      name: "express_route_ports_list_by_resource_group",
      description: "List all the ExpressRoutePort resources in the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ExpressRoutePortListResult> =>
          client.listExpressRoutePortsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_ports_delete",
      description: "Delete the specified ExpressRoutePort resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portTargetSchema,
      handler: (input) =>
        run(portTargetSchema, input, async (parsed): Promise<void> => {
          await client.deleteExpressRoutePort(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRoutePortName
          );
          return undefined;
        }),
    },
    {
      name: "express_route_ports_get",
      description: "Retrieve the requested ExpressRoutePort resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portTargetSchema,
      handler: (input) =>
        run(portTargetSchema, input, async (parsed): Promise<ExpressRoutePort> =>
          client.getExpressRoutePort(parsed.subscriptionId, parsed.resourceGroupName, parsed.expressRoutePortName)
        ),
    },
    {
      name: "express_route_ports_update_tags",
      description: "Update the tags of an ExpressRoutePort resource.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ExpressRoutePort> =>
          client.updateExpressRoutePortTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRoutePortName,
            parsed.parameters as TagsObject
          )
        ),
    },
    {
      name: "express_route_ports_create_or_update",
      description: "Create or update the specified ExpressRoutePort resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ExpressRoutePort> =>
          client.createOrUpdateExpressRoutePort(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRoutePortName,
            parsed.parameters as ExpressRoutePort
          )
        ),
    },
    {
      name: "express_route_links_list",
      description: "Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      operationId: "ExpressRouteLinks_List",
      inputSchema: portTargetSchema,
      handler: (input) =>
        run(portTargetSchema, input, async (parsed): Promise<ExpressRouteLinkListResult> =>
          client.listExpressRouteLinks(parsed.subscriptionId, parsed.resourceGroupName, parsed.expressRoutePortName)
        ),
    },
    {
      name: "express_route_links_get",
      description: "Retrieve the specified ExpressRouteLink resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
      operationId: "ExpressRouteLinks_Get",
      inputSchema: linkTargetSchema,
      handler: (input) =>
        run(linkTargetSchema, input, async (parsed): Promise<ExpressRouteLink> =>
          client.getExpressRouteLink(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRoutePortName,
            parsed.linkName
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
