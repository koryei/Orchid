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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const callOptions = {
  subscriptionId: z
    .string()
    .min(1)
    .optional()
    .describe("Azure subscription id overriding the client default"),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-04-01"),
};

const subscriptionSchema = z.object({ ...callOptions }).strict();

const locationGetSchema = z
  .object({
    locationName: z.string().min(1).describe("Name of the ExpressRoutePort peering location"),
    ...callOptions,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
    ...callOptions,
  })
  .strict();

const portSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
    expressRoutePortName: z.string().min(1).describe("The name of the ExpressRoutePort resource"),
    ...callOptions,
  })
  .strict();

const tagsSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
    expressRoutePortName: z.string().min(1).describe("The name of the ExpressRoutePort resource"),
    tags: z.record(z.string()).optional().describe("Resource tags to merge onto the port"),
    ...callOptions,
  })
  .strict();

const portBodySchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
    expressRoutePortName: z.string().min(1).describe("The name of the ExpressRoutePort resource"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        bandwidthInGbps: z.number().optional().describe("Bandwidth of procured ports in Gbps"),
        encapsulation: z
          .enum(["Dot1Q", "QinQ"])
          .optional()
          .describe("Encapsulation method on physical ports"),
        peeringLocation: z.string().optional().describe("Peering location the port is mapped to"),
        resourceGuid: z.string().optional().describe("The resource GUID property"),
        links: z
          .array(
            z
              .object({
                name: z.string().optional().describe("Name of the child link resource"),
                properties: z
                  .object({
                    adminState: z.enum(["Enabled", "Disabled"]).optional().describe("Administrative state"),
                  })
                  .strict()
                  .optional()
                  .describe("Properties specific to the link"),
              })
              .strict()
          )
          .optional()
          .describe("The set of physical links of the ExpressRoutePort resource"),
      })
      .strict()
      .optional()
      .describe("Properties specific to ExpressRoutePort resources"),
    ...callOptions,
  })
  .strict();

const linkSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
    expressRoutePortName: z.string().min(1).describe("The name of the ExpressRoutePort resource"),
    linkName: z.string().min(1).describe("The name of the ExpressRouteLink resource"),
    ...callOptions,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

function callOptionsOf(parsed: { subscriptionId?: string; apiVersion?: string }): {
  subscriptionId?: string;
  apiVersion?: string;
} {
  return { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion };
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
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            client.listExpressRoutePorts(callOptionsOf(parsed))
        ),
    },
    {
      name: "express_route_ports_locations_list",
      description:
        "Retrieve all ExpressRoutePort peering locations in the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      operationId: "ExpressRoutePortsLocations_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ExpressRoutePortsLocationListResult> =>
            client.listExpressRoutePortsLocations(callOptionsOf(parsed))
        ),
    },
    {
      name: "express_route_ports_locations_get",
      description:
        "Retrieve a single ExpressRoutePort peering location with its available bandwidths from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      operationId: "ExpressRoutePortsLocations_Get",
      inputSchema: locationGetSchema,
      handler: (input) =>
        run(
          locationGetSchema,
          input,
          async (parsed): Promise<ExpressRoutePortsLocation> =>
            client.getExpressRoutePortsLocation(parsed.locationName, callOptionsOf(parsed))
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
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            client.listExpressRoutePortsByResourceGroup(parsed.resourceGroupName, callOptionsOf(parsed))
        ),
    },
    {
      name: "express_route_ports_delete",
      description:
        "Delete the specified ExpressRoutePort resource from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, async (parsed): Promise<void> => {
          await client.deleteExpressRoutePort(
            parsed.resourceGroupName,
            parsed.expressRoutePortName,
            callOptionsOf(parsed)
          );
        }),
    },
    {
      name: "express_route_ports_get",
      description:
        "Retrieve the requested ExpressRoutePort resource from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portSchema,
      handler: (input) =>
        run(
          portSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.getExpressRoutePort(
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              callOptionsOf(parsed)
            )
        ),
    },
    {
      name: "express_route_ports_update_tags",
      description:
        "Update ExpressRoutePort tags from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_UpdateTags",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(
          tagsSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            client.updateExpressRoutePortTags(
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.tags === undefined ? {} : { tags: parsed.tags },
              callOptionsOf(parsed)
            )
        ),
    },
    {
      name: "express_route_ports_create_or_update",
      description:
        "Create or update the specified ExpressRoutePort resource from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_CreateOrUpdate",
      inputSchema: portBodySchema,
      handler: (input) =>
        run(portBodySchema, input, async (parsed): Promise<ExpressRoutePort> => {
          const body: ExpressRoutePort = {};
          if (parsed.location !== undefined) {
            body.location = parsed.location;
          }
          if (parsed.tags !== undefined) {
            body.tags = parsed.tags;
          }
          if (parsed.properties !== undefined) {
            const links = parsed.properties.links?.map((link) => {
              const value: ExpressRouteLink = {};
              if (link.name !== undefined) {
                value.name = link.name;
              }
              if (link.properties !== undefined) {
                value.properties = { adminState: link.properties.adminState };
              }
              return value;
            });
            body.properties = {
              bandwidthInGbps: parsed.properties.bandwidthInGbps,
              encapsulation: parsed.properties.encapsulation,
              peeringLocation: parsed.properties.peeringLocation,
              resourceGuid: parsed.properties.resourceGuid,
              links,
            };
          }
          return client.createOrUpdateExpressRoutePort(
            parsed.resourceGroupName,
            parsed.expressRoutePortName,
            body,
            callOptionsOf(parsed)
          );
        }),
    },
    {
      name: "express_route_links_list",
      description:
        "Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      operationId: "ExpressRouteLinks_List",
      inputSchema: portSchema,
      handler: (input) =>
        run(
          portSchema,
          input,
          async (parsed): Promise<ExpressRouteLinkListResult> =>
            client.listExpressRouteLinks(
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              callOptionsOf(parsed)
            )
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
        run(
          linkSchema,
          input,
          async (parsed): Promise<ExpressRouteLink> =>
            client.getExpressRouteLink(
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.linkName,
              callOptionsOf(parsed)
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
