/**
 * Semantic MCP server for the AWS App Mesh API (2019-01-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppMeshClient,
  type JsonObject,
  type MeshOwnerQuery,
  type PageQuery,
} from "./client";

const resourceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the App Mesh resource (1-255 characters).");

const accountIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("12-digit Amazon Web Services IAM account ID of the service mesh owner.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN) that identifies the App Mesh resource.");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results returned in a single page (1-100).");

const nextTokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous list call.");

const jsonObjectSchema = z
  .record(z.unknown())
  .describe("JSON request payload exactly as documented by the App Mesh API operation.");

const tagRefSchema = z.object({
  key: z.string().min(1).max(128).describe("Tag key, up to 128 characters."),
  value: z.string().max(256).describe("Tag value, up to 256 characters."),
});

const pageSchema = {
  limit: limitSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

const meshOwnerSchema = { meshOwner: accountIdSchema.optional() };

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppMeshClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppMeshClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AppMeshClient) => Promise<unknown>;
}

let sharedClient: AppMeshClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppMeshClient {
  if (sharedClient === null) {
    sharedClient = new AppMeshClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AppMeshClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

function ownerQuery(input: { meshOwner?: string }): MeshOwnerQuery {
  return input.meshOwner === undefined ? {} : { meshOwner: input.meshOwner };
}

function pageQuery(input: { limit?: number; nextToken?: string }): PageQuery {
  const query: PageQuery = {};
  if (input.limit !== undefined) {
    query.limit = input.limit;
  }
  if (input.nextToken !== undefined) {
    query.nextToken = input.nextToken;
  }
  return query;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateGatewayRoute",
    description: "Creates a gateway route attached to a virtual gateway in a service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.createGatewayRoute(
        input.meshName,
        input.virtualGatewayName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "ListGatewayRoutes",
    description: "Returns a list of existing gateway routes that are associated to a virtual gateway.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      ...meshOwnerSchema,
      ...pageSchema,
    }),
    handler: (input, client) =>
      client.listGatewayRoutes(input.meshName, input.virtualGatewayName, {
        ...ownerQuery(input),
        ...pageQuery(input),
      }),
  }),
  defineTool({
    name: "CreateMesh",
    description: "Creates a service mesh, the logical boundary for traffic between services.",
    method: "PUT",
    path: "/v20190125/meshes",
    inputSchema: z.object({ body: jsonObjectSchema }),
    handler: (input, client) => client.createMesh(input.body as JsonObject),
  }),
  defineTool({
    name: "ListMeshes",
    description: "Returns a list of existing service meshes.",
    method: "GET",
    path: "/v20190125/meshes",
    inputSchema: z.object({ ...pageSchema }),
    handler: (input, client) => client.listMeshes(pageQuery(input)),
  }),
  defineTool({
    name: "CreateRoute",
    description: "Creates a route that is associated with a virtual router.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.createRoute(
        input.meshName,
        input.virtualRouterName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "ListRoutes",
    description: "Returns a list of existing routes in a service mesh.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      ...meshOwnerSchema,
      ...pageSchema,
    }),
    handler: (input, client) =>
      client.listRoutes(input.meshName, input.virtualRouterName, {
        ...ownerQuery(input),
        ...pageQuery(input),
      }),
  }),
  defineTool({
    name: "CreateVirtualGateway",
    description: "Creates a virtual gateway that lets resources outside a mesh reach inside it.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualGateways",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.createVirtualGateway(input.meshName, input.body as JsonObject, ownerQuery(input)),
  }),
  defineTool({
    name: "ListVirtualGateways",
    description: "Returns a list of existing virtual gateways in a service mesh.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualGateways",
    inputSchema: z.object({ meshName: resourceNameSchema, ...meshOwnerSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listVirtualGateways(input.meshName, { ...ownerQuery(input), ...pageQuery(input) }),
  }),
  defineTool({
    name: "CreateVirtualNode",
    description: "Creates a virtual node, a logical pointer to a task group such as an ECS service.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualNodes",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.createVirtualNode(input.meshName, input.body as JsonObject, ownerQuery(input)),
  }),
  defineTool({
    name: "ListVirtualNodes",
    description: "Returns a list of existing virtual nodes.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualNodes",
    inputSchema: z.object({ meshName: resourceNameSchema, ...meshOwnerSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listVirtualNodes(input.meshName, { ...ownerQuery(input), ...pageQuery(input) }),
  }),
  defineTool({
    name: "CreateVirtualRouter",
    description: "Creates a virtual router within a service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualRouters",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.createVirtualRouter(input.meshName, input.body as JsonObject, ownerQuery(input)),
  }),
  defineTool({
    name: "ListVirtualRouters",
    description: "Returns a list of existing virtual routers in a service mesh.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualRouters",
    inputSchema: z.object({ meshName: resourceNameSchema, ...meshOwnerSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listVirtualRouters(input.meshName, { ...ownerQuery(input), ...pageQuery(input) }),
  }),
  defineTool({
    name: "CreateVirtualService",
    description: "Creates a virtual service abstraction within a service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualServices",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.createVirtualService(input.meshName, input.body as JsonObject, ownerQuery(input)),
  }),
  defineTool({
    name: "ListVirtualServices",
    description: "Returns a list of existing virtual services in a service mesh.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualServices",
    inputSchema: z.object({ meshName: resourceNameSchema, ...meshOwnerSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listVirtualServices(input.meshName, { ...ownerQuery(input), ...pageQuery(input) }),
  }),
  defineTool({
    name: "DeleteGatewayRoute",
    description: "Deletes an existing gateway route.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      gatewayRouteName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.deleteGatewayRoute(
        input.meshName,
        input.virtualGatewayName,
        input.gatewayRouteName,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "DescribeGatewayRoute",
    description: "Describes an existing gateway route.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      gatewayRouteName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.describeGatewayRoute(
        input.meshName,
        input.virtualGatewayName,
        input.gatewayRouteName,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "UpdateGatewayRoute",
    description: "Updates an existing gateway route associated to a specified virtual gateway.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      gatewayRouteName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.updateGatewayRoute(
        input.meshName,
        input.virtualGatewayName,
        input.gatewayRouteName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "DeleteMesh",
    description: "Deletes an existing service mesh that has no remaining resources.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}",
    inputSchema: z.object({ meshName: resourceNameSchema }),
    handler: (input, client) => client.deleteMesh(input.meshName),
  }),
  defineTool({
    name: "DescribeMesh",
    description: "Describes an existing service mesh.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}",
    inputSchema: z.object({ meshName: resourceNameSchema, ...meshOwnerSchema }),
    handler: (input, client) => client.describeMesh(input.meshName, ownerQuery(input)),
  }),
  defineTool({
    name: "UpdateMesh",
    description: "Updates an existing service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}",
    inputSchema: z.object({ meshName: resourceNameSchema, body: jsonObjectSchema }),
    handler: (input, client) => client.updateMesh(input.meshName, input.body as JsonObject),
  }),
  defineTool({
    name: "DeleteRoute",
    description: "Deletes an existing route from a virtual router.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      routeName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.deleteRoute(input.meshName, input.virtualRouterName, input.routeName, ownerQuery(input)),
  }),
  defineTool({
    name: "DescribeRoute",
    description: "Describes an existing route.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      routeName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.describeRoute(
        input.meshName,
        input.virtualRouterName,
        input.routeName,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "UpdateRoute",
    description: "Updates an existing route for a specified service mesh and virtual router.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      routeName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.updateRoute(
        input.meshName,
        input.virtualRouterName,
        input.routeName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "DeleteVirtualGateway",
    description: "Deletes an existing virtual gateway that has no gateway routes.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.deleteVirtualGateway(input.meshName, input.virtualGatewayName, ownerQuery(input)),
  }),
  defineTool({
    name: "DescribeVirtualGateway",
    description: "Describes an existing virtual gateway.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.describeVirtualGateway(input.meshName, input.virtualGatewayName, ownerQuery(input)),
  }),
  defineTool({
    name: "UpdateVirtualGateway",
    description: "Updates an existing virtual gateway in a specified service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualGatewayName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.updateVirtualGateway(
        input.meshName,
        input.virtualGatewayName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "DeleteVirtualNode",
    description: "Deletes an existing virtual node.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}/virtualNodes/{virtualNodeName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualNodeName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.deleteVirtualNode(input.meshName, input.virtualNodeName, ownerQuery(input)),
  }),
  defineTool({
    name: "DescribeVirtualNode",
    description: "Describes an existing virtual node.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualNodes/{virtualNodeName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualNodeName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.describeVirtualNode(input.meshName, input.virtualNodeName, ownerQuery(input)),
  }),
  defineTool({
    name: "UpdateVirtualNode",
    description: "Updates an existing virtual node in a specified service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualNodes/{virtualNodeName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualNodeName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.updateVirtualNode(
        input.meshName,
        input.virtualNodeName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "DeleteVirtualRouter",
    description: "Deletes an existing virtual router that has no routes.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}/virtualRouters/{virtualRouterName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.deleteVirtualRouter(input.meshName, input.virtualRouterName, ownerQuery(input)),
  }),
  defineTool({
    name: "DescribeVirtualRouter",
    description: "Describes an existing virtual router.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualRouters/{virtualRouterName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.describeVirtualRouter(input.meshName, input.virtualRouterName, ownerQuery(input)),
  }),
  defineTool({
    name: "UpdateVirtualRouter",
    description: "Updates an existing virtual router in a specified service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualRouters/{virtualRouterName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualRouterName: resourceNameSchema,
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.updateVirtualRouter(
        input.meshName,
        input.virtualRouterName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "DeleteVirtualService",
    description: "Deletes an existing virtual service.",
    method: "DELETE",
    path: "/v20190125/meshes/{meshName}/virtualServices/{virtualServiceName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualServiceName: z.string().min(1).describe("Name of the virtual service."),
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.deleteVirtualService(input.meshName, input.virtualServiceName, ownerQuery(input)),
  }),
  defineTool({
    name: "DescribeVirtualService",
    description: "Describes an existing virtual service.",
    method: "GET",
    path: "/v20190125/meshes/{meshName}/virtualServices/{virtualServiceName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualServiceName: z.string().min(1).describe("Name of the virtual service."),
      ...meshOwnerSchema,
    }),
    handler: (input, client) =>
      client.describeVirtualService(input.meshName, input.virtualServiceName, ownerQuery(input)),
  }),
  defineTool({
    name: "UpdateVirtualService",
    description: "Updates an existing virtual service in a specified service mesh.",
    method: "PUT",
    path: "/v20190125/meshes/{meshName}/virtualServices/{virtualServiceName}",
    inputSchema: z.object({
      meshName: resourceNameSchema,
      virtualServiceName: z.string().min(1).describe("Name of the virtual service."),
      ...meshOwnerSchema,
      body: jsonObjectSchema,
    }),
    handler: (input, client) =>
      client.updateVirtualService(
        input.meshName,
        input.virtualServiceName,
        input.body as JsonObject,
        ownerQuery(input)
      ),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for an App Mesh resource.",
    method: "GET",
    path: "/v20190125/tags#resourceArn",
    inputSchema: z.object({ resourceArn: resourceArnSchema, ...pageSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn, pageQuery(input)),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates the specified tags to a resource with the specified ARN.",
    method: "PUT",
    path: "/v20190125/tag#resourceArn",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tags: z.array(tagRefSchema).max(50).describe("Tags to add to the resource."),
    }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as JsonObject),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes specified tags from a resource.",
    method: "PUT",
    path: "/v20190125/untag#resourceArn",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .max(50)
        .describe("Keys of the tags to be removed; values are ignored."),
    }),
    handler: (input, client) =>
      client.untagResource(input.resourceArn, { tagKeys: input.tagKeys } as JsonObject),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AppMeshClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
