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
  type ResourceTags,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");

const resourceGroupSchema = z.string().min(1).describe("Name of the Azure resource group");

const portNameSchema = z.string().min(1).describe("Name of the ExpressRoutePort resource");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags to set on the ExpressRoutePort resource")
  .optional();

const linkSchema = z
  .object({
    adminState: z.enum(["Enabled", "Disabled"]).optional().describe("Administrative state of the physical port"),
    name: z.string().optional().describe("Name of the link resource"),
    id: z.string().optional().describe("Resource id of the link"),
  })
  .strict();

const portBodySchema = z
  .object({
    location: z.string().optional().describe("Azure region of the ExpressRoutePort resource"),
    tags: tagsSchema,
    properties: z
      .object({
        bandwidthInGbps: z.number().int().optional().describe("Bandwidth of procured ports in Gbps"),
        encapsulation: z
          .enum(["Dot1Q", "QinQ"])
          .optional()
          .describe("Encapsulation method on physical ports"),
        peeringLocation: z
          .string()
          .optional()
          .describe("Peering location the ExpressRoutePort is mapped to physically"),
        resourceGuid: z.string().optional().describe("Resource GUID of the ExpressRoutePort resource"),
        links: z.array(linkSchema).optional().describe("The set of physical links of the ExpressRoutePort"),
      })
      .strict()
      .optional()
      .describe("Properties of the ExpressRoutePort resource"),
  })
  .strict();

const listPortsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
  })
  .strict();

const listLocationsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
  })
  .strict();

const getLocationSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    locationName: z.string().min(1).describe("Name of the requested ExpressRoutePort peering location"),
  })
  .strict();

const listPortsByGroupSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
  })
  .strict();

const portTargetSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    expressRoutePortName: portNameSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    expressRoutePortName: portNameSchema,
    tags: tagsSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    expressRoutePortName: portNameSchema,
    body: portBodySchema,
  })
  .strict();

const linkTargetSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    expressRoutePortName: portNameSchema,
    linkName: z.string().min(1).describe("Name of the ExpressRouteLink resource"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function scoped(client: OrchidClient, subscriptionId: string | undefined): OrchidClient {
  if (subscriptionId === undefined || subscriptionId === client.subscriptionId) {
    return client;
  }
  return new OrchidClient({
    baseUrl: client.baseUrl,
    subscriptionId,
    apiVersion: client.apiVersion,
  });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_ports_list",
      description:
        "List all ExpressRoutePort resources in the specified subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_List",
      inputSchema: listPortsSchema,
      handler: (input) =>
        run(
          listPortsSchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            scoped(client, parsed.subscriptionId).listExpressRoutePorts()
        ),
    },
    {
      name: "express_route_ports_locations_list",
      description:
        "Retrieve all ExpressRoutePort peering locations without bandwidth inventory (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      operationId: "ExpressRoutePortsLocations_List",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(
          listLocationsSchema,
          input,
          async (parsed): Promise<ExpressRoutePortsLocationListResult> =>
            scoped(client, parsed.subscriptionId).listExpressRoutePortsLocations()
        ),
    },
    {
      name: "express_route_ports_locations_get",
      description:
        "Retrieve a single ExpressRoutePort peering location including available bandwidths (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      operationId: "ExpressRoutePortsLocations_Get",
      inputSchema: getLocationSchema,
      handler: (input) =>
        run(
          getLocationSchema,
          input,
          async (parsed): Promise<ExpressRoutePortsLocation> =>
            scoped(client, parsed.subscriptionId).getExpressRoutePortsLocation(parsed.locationName)
        ),
    },
    {
      name: "express_route_ports_list_by_resource_group",
      description:
        "List all ExpressRoutePort resources in the specified resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      operationId: "ExpressRoutePorts_ListByResourceGroup",
      inputSchema: listPortsByGroupSchema,
      handler: (input) =>
        run(
          listPortsByGroupSchema,
          input,
          async (parsed): Promise<ExpressRoutePortListResult> =>
            scoped(client, parsed.subscriptionId).listExpressRoutePortsByResourceGroup(parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_ports_delete",
      description:
        "Delete the specified ExpressRoutePort resource (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portTargetSchema,
      handler: (input) =>
        run(portTargetSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await scoped(client, parsed.subscriptionId).deleteExpressRoutePort(
            parsed.resourceGroupName,
            parsed.expressRoutePortName
          );
          return { deleted: true };
        }),
    },
    {
      name: "express_route_ports_get",
      description:
        "Retrieve the requested ExpressRoutePort resource (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portTargetSchema,
      handler: (input) =>
        run(
          portTargetSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            scoped(client, parsed.subscriptionId).getExpressRoutePort(
              parsed.resourceGroupName,
              parsed.expressRoutePortName
            )
        ),
    },
    {
      name: "express_route_ports_update_tags",
      description:
        "Update ExpressRoutePort tags (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ExpressRoutePort> => {
          const tags: ResourceTags = parsed.tags ?? {};
          return scoped(client, parsed.subscriptionId).updateExpressRoutePortTags(
            parsed.resourceGroupName,
            parsed.expressRoutePortName,
            { tags }
          );
        }),
    },
    {
      name: "express_route_ports_create_or_update",
      description:
        "Create or update the specified ExpressRoutePort resource (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      operationId: "ExpressRoutePorts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ExpressRoutePort> =>
            scoped(client, parsed.subscriptionId).createOrUpdateExpressRoutePort(
              parsed.resourceGroupName,
              parsed.expressRoutePortName,
              parsed.body as ExpressRoutePort
            )
        ),
    },
    {
      name: "express_route_links_list",
      description:
        "Retrieve the ExpressRouteLink sub-resources of an ExpressRoutePort (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      operationId: "ExpressRouteLinks_List",
      inputSchema: portTargetSchema,
      handler: (input) =>
        run(
          portTargetSchema,
          input,
          async (parsed): Promise<ExpressRouteLinkListResult> =>
            scoped(client, parsed.subscriptionId).listExpressRouteLinks(
              parsed.resourceGroupName,
              parsed.expressRoutePortName
            )
        ),
    },
    {
      name: "express_route_links_get",
      description:
        "Retrieve the specified ExpressRouteLink resource (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
      operationId: "ExpressRouteLinks_Get",
      inputSchema: linkTargetSchema,
      handler: (input) =>
        run(
          linkTargetSchema,
          input,
          async (parsed): Promise<ExpressRouteLink> =>
            scoped(client, parsed.subscriptionId).getExpressRouteLink(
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
