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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const expressRoutePortNameSchema = z.string().min(1).describe("The name of the ExpressRoutePort resource.");
const locationNameSchema = z.string().min(1).describe("Name of the requested ExpressRoutePort peering location.");
const linkNameSchema = z.string().min(1).describe("The name of the ExpressRouteLink resource.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");
const linkPropertiesSchema = z
  .object({
    adminState: z.string().optional().describe("Administrative state of the physical port: Enabled or Disabled."),
    connectorType: z.string().optional().describe("Physical fiber port type: LC or SC."),
    interfaceName: z.string().optional().describe("Name of Azure router interface."),
    patchPanelId: z.string().optional().describe("Mapping between physical port to patch panel port."),
    provisioningState: z.string().optional().describe("Provisioning state of the ExpressRouteLink resource."),
    rackId: z.string().optional().describe("Mapping of physical patch panel to rack."),
    routerName: z.string().optional().describe("Name of Azure router associated with physical port."),
  })
  .strict();

const expressRouteLinkSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Name of child port resource."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: linkPropertiesSchema.optional(),
  })
  .strict();

const portPropertiesSchema = z
  .object({
    allocationDate: z.string().optional().describe("Date of the physical port allocation."),
    bandwidthInGbps: z.number().optional().describe("Bandwidth of procured ports in Gbps."),
    circuits: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    encapsulation: z.string().optional().describe("Encapsulation method on physical ports: Dot1Q or QinQ."),
    etherType: z.string().optional().describe("Ether type of the physical port."),
    links: z.array(expressRouteLinkSchema).optional().describe("The set of physical links of the ExpressRoutePort."),
    mtu: z.string().optional().describe("Maximum transmission unit of the physical port pair(s)."),
    peeringLocation: z.string().optional().describe("The peering location the ExpressRoutePort is mapped to."),
    provisionedBandwidthInGbps: z.number().optional().describe("Aggregate Gbps of associated circuit bandwidths."),
    provisioningState: z.string().optional().describe("Provisioning state of the ExpressRoutePort resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the ExpressRoutePort resource."),
  })
  .strict();

const expressRoutePortSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: portPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Tags object for patch operations.");

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const locationGetSchema = z
  .object({ subscriptionId: subscriptionIdSchema, locationName: locationNameSchema })
  .strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const portScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    body: tagsObjectSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    body: expressRoutePortSchema,
  })
  .strict();

const linkGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    linkName: linkNameSchema,
  })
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
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            client.listExpressRoutePorts(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_ports_locations_list",
      description:
        "Retrieve all ExpressRoutePort peering locations in the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      operationId: "ExpressRoutePortsLocations_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ExpressRoutePortsLocationListResult> =>
            client.listExpressRoutePortsLocations(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_ports_locations_get",
      description:
        "Retrieve a single ExpressRoutePort peering location, including available bandwidths, from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      operationId: "ExpressRoutePortsLocations_Get",
      inputSchema: locationGetSchema,
      handler: (input) =>
        run(
          locationGetSchema,
          input,
          async (parsed): Promise<ExpressRoutePortsLocation> =>
            client.getExpressRoutePortsLocation(parsed.subscriptionId, parsed.locationName)
        ),
    },
    {
      name: "express_route_ports_list_by_resource_group",
      description:
        "List all ExpressRoutePort resources in the specified resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            client.listExpressRoutePortsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_ports_delete",
      description:
        "Delete the specified ExpressRoutePort resource via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portScopeSchema,
      handler: (input) =>
        run(portScopeSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteExpressRoutePort(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRoutePortName
          );
          return { deleted: true };
        }),
    },
    {
      name: "express_route_ports_get",
      description:
        "Retrieve the requested ExpressRoutePort resource from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portScopeSchema,
      handler: (input) =>
        run(
          portScopeSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.getExpressRoutePort(parsed.subscriptionId, parsed.resourceGroupName, parsed.expressRoutePortName)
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
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.updateExpressRoutePortTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.body as TagsObject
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
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.createOrUpdateExpressRoutePort(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.body as ExpressRoutePort
            )
        ),
    },
    {
      name: "express_route_links_list",
      description:
        "Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      operationId: "ExpressRouteLinks_List",
      inputSchema: portScopeSchema,
      handler: (input) =>
        run(
          portScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteLinkListResult> =>
            client.listExpressRouteLinks(parsed.subscriptionId, parsed.resourceGroupName, parsed.expressRoutePortName)
        ),
    },
    {
      name: "express_route_links_get",
      description:
        "Retrieve the specified ExpressRouteLink resource from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
      operationId: "ExpressRouteLinks_Get",
      inputSchema: linkGetSchema,
      handler: (input) =>
        run(
          linkGetSchema,
          input,
          async (parsed): Promise<ExpressRouteLink> =>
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
