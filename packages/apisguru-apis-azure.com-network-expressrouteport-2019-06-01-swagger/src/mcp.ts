import { z } from "zod";
import {
  ApiError,
  ExpressRoutePortClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const expressRoutePortNameSchema = z.string().min(1).describe("The name of the ExpressRoutePort.");
const linkNameSchema = z.string().min(1).describe("The name of the ExpressRouteLink.");
const locationNameSchema = z.string().min(1).describe("Name of the ExpressRoutePort peering location.");

const tagsSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const linkPropertiesSchema = z
  .object({
    adminState: z.enum(["Enabled", "Disabled"]).optional().describe("Administrative state of the port."),
    connectorType: z.enum(["LC", "SC"]).optional().describe("Physical fiber port type."),
    interfaceName: z.string().optional().describe("Name of Azure router interface."),
    patchPanelId: z.string().optional().describe("Mapping between physical port and patch panel port."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    rackId: z.string().optional().describe("Mapping of physical patch panel to rack."),
    routerName: z.string().optional().describe("Name of Azure router associated with the port."),
  })
  .strict();

const expressRoutePortSchema: z.ZodType<ExpressRoutePort> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string of the resource."),
    properties: z
      .object({
        allocationDate: z.string().optional().describe("Date of the physical port allocation."),
        bandwidthInGbps: z.number().int().optional().describe("Bandwidth of procured ports in Gbps."),
        circuits: z
          .array(z.object({ id: z.string().optional() }).strict())
          .optional()
          .describe("ExpressRoute circuits provisioned on this port."),
        encapsulation: z
          .enum(["Dot1Q", "QinQ"])
          .optional()
          .describe("Encapsulation method on physical ports."),
        etherType: z.string().optional().describe("Ether type of the physical port."),
        links: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: linkPropertiesSchema.optional(),
              })
              .strict()
          )
          .optional()
          .describe("The set of physical links of the ExpressRoutePort resource."),
        mtu: z.string().optional().describe("Maximum transmission unit of the physical port pair(s)."),
        peeringLocation: z.string().optional().describe("The peering location of the port."),
        provisionedBandwidthInGbps: z.number().optional().describe("Aggregate Gbps of circuits."),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional().describe("The resource GUID property."),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const locationGetSchema = z
  .object({ subscriptionId: subscriptionIdSchema, locationName: locationNameSchema })
  .strict();

const resourceGroupListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const portKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
  })
  .strict();

const portBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    body: expressRoutePortSchema.describe("Parameters supplied to the create ExpressRoutePort operation."),
  })
  .strict();

const portTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    body: tagsSchema.describe("Parameters supplied to update ExpressRoutePort resource tags."),
  })
  .strict();

const linkKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRoutePortName: expressRoutePortNameSchema,
    linkName: linkNameSchema,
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
export function createMcpTools(client: ExpressRoutePortClient): readonly McpTool[] {
  return [
    {
      name: "express_route_ports_list",
      description: "List all the ExpressRoutePort resources in the specified subscription.",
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
        "Retrieves all ExpressRoutePort peering locations without per-location available bandwidths.",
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
        "Retrieves a single ExpressRoutePort peering location including available bandwidths.",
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
      description: "List all the ExpressRoutePort resources in the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            client.listExpressRoutePortsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_ports_get",
      description: "Retrieves the requested ExpressRoutePort resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portKeySchema,
      handler: (input) =>
        run(
          portKeySchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.getExpressRoutePort(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRoutePortName
            )
        ),
    },
    {
      name: "express_route_ports_create_or_update",
      description: "Creates or updates the specified ExpressRoutePort resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_CreateOrUpdate",
      inputSchema: portBodySchema,
      handler: (input) =>
        run(
          portBodySchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.createOrUpdateExpressRoutePort(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_ports_update_tags",
      description: "Update ExpressRoutePort tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_UpdateTags",
      inputSchema: portTagsSchema,
      handler: (input) =>
        run(
          portTagsSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.updateExpressRoutePortTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_ports_delete",
      description: "Deletes the specified ExpressRoutePort resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portKeySchema,
      handler: (input) =>
        run(portKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteExpressRoutePort(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRoutePortName
          );
          return null;
        }),
    },
    {
      name: "express_route_links_list",
      description: "Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      operationId: "ExpressRouteLinks_List",
      inputSchema: portKeySchema,
      handler: (input) =>
        run(
          portKeySchema,
          input,
          async (parsed): Promise<ExpressRouteLinkListResult> =>
            client.listExpressRouteLinks(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRoutePortName
            )
        ),
    },
    {
      name: "express_route_links_get",
      description: "Retrieves the specified ExpressRouteLink resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
      operationId: "ExpressRouteLinks_Get",
      inputSchema: linkKeySchema,
      handler: (input) =>
        run(
          linkKeySchema,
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
export function createMcpServer(client: ExpressRoutePortClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRoutePortClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRoutePortClient());
