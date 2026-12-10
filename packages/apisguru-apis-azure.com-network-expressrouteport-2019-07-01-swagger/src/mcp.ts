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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressrouteport-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const PORTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts";
const LOCATIONS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations";
const LOCATION_BY_NAME = `${LOCATIONS}/{locationName}`;
const PORTS_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts";
const PORT_BY_NAME = `${PORTS_BY_GROUP}/{expressRoutePortName}`;
const LINKS = `${PORT_BY_NAME}/links`;
const LINK_BY_NAME = `${LINKS}/{linkName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const expressRoutePortName = z.string().min(1).describe("The name of the ExpressRoutePort resource.");
const linkName = z.string().min(1).describe("The name of the ExpressRouteLink resource.");
const locationName = z.string().min(1).describe("Name of the requested ExpressRoutePort peering location.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-07-01.");

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const portSchema = z
  .object({ subscriptionId, resourceGroupName, expressRoutePortName, apiVersion })
  .strict();
const linkSchema = z
  .object({ subscriptionId, resourceGroupName, expressRoutePortName, linkName, apiVersion })
  .strict();
const locationSchema = z.object({ subscriptionId, locationName, apiVersion }).strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const expressRouteLinkSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        adminState: z.enum(["Enabled", "Disabled"]).optional(),
        connectorType: z.enum(["LC", "SC"]).optional(),
        interfaceName: z.string().optional(),
        macSecConfig: z
          .object({
            cakSecretIdentifier: z.string().optional(),
            cipher: z.enum(["gcm-aes-128", "gcm-aes-256"]).optional(),
            cknSecretIdentifier: z.string().optional(),
          })
          .strict()
          .optional(),
        patchPanelId: z.string().optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        rackId: z.string().optional(),
        routerName: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const expressRoutePortBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    identity: z
      .object({
        principalId: z.string().optional(),
        tenantId: z.string().optional(),
        type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
        userAssignedIdentities: z
          .record(z.object({ clientId: z.string().optional(), principalId: z.string().optional() }).strict())
          .optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        bandwidthInGbps: z.number().optional(),
        circuits: z.array(subResourceSchema).optional(),
        encapsulation: z.enum(["Dot1Q", "QinQ"]).optional(),
        links: z.array(expressRouteLinkSchema).optional(),
        peeringLocation: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("ExpressRoutePort resource definition.");

const portWithBodySchema = portSchema.extend({ body: expressRoutePortBodySchema }).strict();
const portWithTagsSchema = portSchema.extend({ body: tagsObjectSchema }).strict();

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
      description: "List all ExpressRoutePort resources in the specified subscription.",
      method: "GET",
      path: PORTS,
      operationId: "ExpressRoutePorts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ExpressRoutePortListResult> =>
          client.listExpressRoutePorts(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_locations_list",
      description: "Retrieve all ExpressRoutePort peering locations for the specified subscription.",
      method: "GET",
      path: LOCATIONS,
      operationId: "ExpressRoutePortsLocations_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ExpressRoutePortsLocationListResult> =>
          client.listExpressRoutePortsLocations(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_locations_get",
      description: "Retrieve a single ExpressRoutePort peering location with its available bandwidths.",
      method: "GET",
      path: LOCATION_BY_NAME,
      operationId: "ExpressRoutePortsLocations_Get",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<ExpressRoutePortsLocation> =>
          client.getExpressRoutePortsLocation(
            { subscriptionId: parsed.subscriptionId, locationName: parsed.locationName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_list_by_resource_group",
      description: "List all ExpressRoutePort resources in the specified resource group.",
      method: "GET",
      path: PORTS_BY_GROUP,
      operationId: "ExpressRoutePorts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ExpressRoutePortListResult> =>
          client.listExpressRoutePortsByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_delete",
      description: "Delete the specified ExpressRoutePort resource.",
      method: "DELETE",
      path: PORT_BY_NAME,
      operationId: "ExpressRoutePorts_Delete",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, async (parsed): Promise<void> =>
          client.deleteExpressRoutePort(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_get",
      description: "Retrieve the requested ExpressRoutePort resource.",
      method: "GET",
      path: PORT_BY_NAME,
      operationId: "ExpressRoutePorts_Get",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, async (parsed): Promise<ExpressRoutePort> =>
          client.getExpressRoutePort(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_update_tags",
      description: "Update the tags of an ExpressRoutePort resource.",
      method: "PATCH",
      path: PORT_BY_NAME,
      operationId: "ExpressRoutePorts_UpdateTags",
      inputSchema: portWithTagsSchema,
      handler: (input) =>
        run(portWithTagsSchema, input, async (parsed): Promise<ExpressRoutePort> =>
          client.updateExpressRoutePortTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_ports_create_or_update",
      description: "Create or update the specified ExpressRoutePort resource.",
      method: "PUT",
      path: PORT_BY_NAME,
      operationId: "ExpressRoutePorts_CreateOrUpdate",
      inputSchema: portWithBodySchema,
      handler: (input) =>
        run(portWithBodySchema, input, async (parsed): Promise<ExpressRoutePort> =>
          client.createOrUpdateExpressRoutePort(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            parsed.body as ExpressRoutePort,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_links_list",
      description: "Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort resource.",
      method: "GET",
      path: LINKS,
      operationId: "ExpressRouteLinks_List",
      inputSchema: portSchema,
      handler: (input) =>
        run(portSchema, input, async (parsed): Promise<ExpressRouteLinkListResult> =>
          client.listExpressRouteLinks(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_links_get",
      description: "Retrieve the specified ExpressRouteLink resource.",
      method: "GET",
      path: LINK_BY_NAME,
      operationId: "ExpressRouteLinks_Get",
      inputSchema: linkSchema,
      handler: (input) =>
        run(linkSchema, input, async (parsed): Promise<ExpressRouteLink> =>
          client.getExpressRouteLink(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRoutePortName: parsed.expressRoutePortName,
              linkName: parsed.linkName,
            },
            { apiVersion: parsed.apiVersion }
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
