/**
 * Semantic MCP server for the AWS App Mesh API (2018-10-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppMeshClient,
  type CreateRouteInput,
  type CreateVirtualNodeInput,
  type CreateVirtualRouterInput,
  type JsonObject,
  type ListRoutesInput,
  type ListVirtualNodesInput,
  type ListVirtualRoutersInput,
  type MeshNameInput,
  type RouteNameInput,
  type UpdateRouteInput,
  type UpdateVirtualNodeInput,
  type UpdateVirtualRouterInput,
  type VirtualNodeNameInput,
  type VirtualRouterNameInput,
} from "./client";

const resourceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("App Mesh resource name; 1 to 255 characters.");

const clientTokenSchema = z
  .string()
  .max(36)
  .describe("Idempotency token: up to 36 letters, numbers, hyphens and underscores.");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page, between 1 and 100.");

const nextTokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const portNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(65535)
  .describe("TCP port number, between 1 and 65535.");

const portProtocolSchema = z.enum(["http", "tcp"]).describe("Protocol used by the port.");

const portMappingSchema = z
  .object({
    port: portNumberSchema.optional(),
    protocol: portProtocolSchema.optional(),
  })
  .describe("Port mapping of a virtual node listener.");

const healthCheckPolicySchema = z
  .object({
    healthyThreshold: z.number().int().min(2).max(10),
    intervalMillis: z.number().int().min(5000).max(300000),
    path: z.string().optional(),
    port: portNumberSchema.optional(),
    protocol: portProtocolSchema,
    timeoutMillis: z.number().int().min(2000).max(60000),
    unhealthyThreshold: z.number().int().min(2).max(10),
  })
  .describe("Health check policy of a virtual node listener.");

const listenerSchema = z
  .object({
    healthCheck: healthCheckPolicySchema.optional(),
    portMapping: portMappingSchema.optional(),
  })
  .describe("Listener for a virtual node.");

const serviceNameSchema = z.string().describe("Service discovery name of a backend service.");

const serviceDiscoverySchema = z
  .object({
    dns: z
      .object({ serviceName: serviceNameSchema.optional() })
      .describe("DNS service discovery information.")
      .optional(),
  })
  .describe("Service discovery information for a virtual node.");

const virtualNodeSpecSchema = z
  .object({
    backends: z.array(serviceNameSchema).describe("Outbound backends.").optional(),
    listeners: z.array(listenerSchema).describe("Inbound listeners.").optional(),
    serviceDiscovery: serviceDiscoverySchema.optional(),
  })
  .describe("Specification of a virtual node.");

const virtualRouterSpecSchema = z
  .object({
    serviceNames: z
      .array(serviceNameSchema)
      .max(10)
      .describe("Service mesh service names to associate with the virtual router.")
      .optional(),
  })
  .describe("Specification of a virtual router.");

const weightedTargetSchema = z
  .object({
    virtualNode: resourceNameSchema.optional(),
    weight: z.number().int().min(0).max(100).optional(),
  })
  .describe("Target virtual node and its relative weight.");

const httpRouteSchema = z
  .object({
    action: z
      .object({
        weightedTargets: z.array(weightedTargetSchema).optional(),
      })
      .optional(),
    match: z
      .object({
        prefix: z.string().describe("Path prefix; must start with /.").optional(),
      })
      .optional(),
  })
  .describe("HTTP routing information for the route.");

const routeSpecSchema = z
  .object({
    httpRoute: httpRouteSchema.optional(),
  })
  .describe("Specification of a route.");

const meshNameParams = { meshName: resourceNameSchema.describe("Name of the service mesh.") };

const virtualNodeNameParams = {
  ...meshNameParams,
  virtualNodeName: resourceNameSchema.describe("Name of the virtual node."),
};

const virtualRouterNameParams = {
  ...meshNameParams,
  virtualRouterName: resourceNameSchema.describe("Name of the virtual router."),
};

const routeNameParams = {
  ...virtualRouterNameParams,
  routeName: resourceNameSchema.describe("Name of the route."),
};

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

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateMesh",
    description: "Creates a new service mesh, the logical boundary for traffic between services.",
    method: "PUT",
    path: "/meshes",
    inputSchema: z.object({ clientToken: clientTokenSchema.optional(), ...meshNameParams }),
    handler: (input, client) => client.createMesh(input),
  }),
  defineTool({
    name: "ListMeshes",
    description: "Returns a list of existing service meshes.",
    method: "GET",
    path: "/meshes",
    inputSchema: z.object({
      limit: limitSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listMeshes(input),
  }),
  defineTool({
    name: "CreateRoute",
    description: "Creates a new route associated with a virtual router.",
    method: "PUT",
    path: "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes",
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      ...virtualRouterNameParams,
      routeName: resourceNameSchema.describe("Name to use for the route."),
      spec: routeSpecSchema,
    }),
    handler: (input, client) => client.createRoute(input as CreateRouteInput),
  }),
  defineTool({
    name: "ListRoutes",
    description: "Returns a list of existing routes in a service mesh.",
    method: "GET",
    path: "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes",
    inputSchema: z.object({
      limit: limitSchema.optional(),
      ...virtualRouterNameParams,
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listRoutes(input as ListRoutesInput),
  }),
  defineTool({
    name: "CreateVirtualNode",
    description: "Creates a new virtual node within a service mesh.",
    method: "PUT",
    path: "/meshes/{meshName}/virtualNodes",
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      ...meshNameParams,
      spec: virtualNodeSpecSchema,
      virtualNodeName: resourceNameSchema.describe("Name to use for the virtual node."),
    }),
    handler: (input, client) => client.createVirtualNode(input as CreateVirtualNodeInput),
  }),
  defineTool({
    name: "ListVirtualNodes",
    description: "Returns a list of existing virtual nodes.",
    method: "GET",
    path: "/meshes/{meshName}/virtualNodes",
    inputSchema: z.object({
      limit: limitSchema.optional(),
      ...meshNameParams,
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listVirtualNodes(input as ListVirtualNodesInput),
  }),
  defineTool({
    name: "CreateVirtualRouter",
    description: "Creates a new virtual router within a service mesh.",
    method: "PUT",
    path: "/meshes/{meshName}/virtualRouters",
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      ...meshNameParams,
      spec: virtualRouterSpecSchema,
      virtualRouterName: resourceNameSchema.describe("Name to use for the virtual router."),
    }),
    handler: (input, client) => client.createVirtualRouter(input as CreateVirtualRouterInput),
  }),
  defineTool({
    name: "ListVirtualRouters",
    description: "Returns a list of existing virtual routers in a service mesh.",
    method: "GET",
    path: "/meshes/{meshName}/virtualRouters",
    inputSchema: z.object({
      limit: limitSchema.optional(),
      ...meshNameParams,
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listVirtualRouters(input as ListVirtualRoutersInput),
  }),
  defineTool({
    name: "DeleteMesh",
    description: "Deletes an existing service mesh after all of its resources are removed.",
    method: "DELETE",
    path: "/meshes/{meshName}",
    inputSchema: z.object(meshNameParams),
    handler: (input, client) => client.deleteMesh(input as MeshNameInput),
  }),
  defineTool({
    name: "DescribeMesh",
    description: "Describes an existing service mesh.",
    method: "GET",
    path: "/meshes/{meshName}",
    inputSchema: z.object(meshNameParams),
    handler: (input, client) => client.describeMesh(input as MeshNameInput),
  }),
  defineTool({
    name: "DeleteRoute",
    description: "Deletes an existing route.",
    method: "DELETE",
    path: "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}",
    inputSchema: z.object(routeNameParams),
    handler: (input, client) => client.deleteRoute(input as RouteNameInput),
  }),
  defineTool({
    name: "DescribeRoute",
    description: "Describes an existing route.",
    method: "GET",
    path: "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}",
    inputSchema: z.object(routeNameParams),
    handler: (input, client) => client.describeRoute(input as RouteNameInput),
  }),
  defineTool({
    name: "UpdateRoute",
    description: "Updates an existing route for a specified service mesh and virtual router.",
    method: "PUT",
    path: "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}",
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      ...routeNameParams,
      spec: routeSpecSchema,
    }),
    handler: (input, client) => client.updateRoute(input as UpdateRouteInput),
  }),
  defineTool({
    name: "DeleteVirtualNode",
    description: "Deletes an existing virtual node.",
    method: "DELETE",
    path: "/meshes/{meshName}/virtualNodes/{virtualNodeName}",
    inputSchema: z.object(virtualNodeNameParams),
    handler: (input, client) => client.deleteVirtualNode(input as VirtualNodeNameInput),
  }),
  defineTool({
    name: "DescribeVirtualNode",
    description: "Describes an existing virtual node.",
    method: "GET",
    path: "/meshes/{meshName}/virtualNodes/{virtualNodeName}",
    inputSchema: z.object(virtualNodeNameParams),
    handler: (input, client) => client.describeVirtualNode(input as VirtualNodeNameInput),
  }),
  defineTool({
    name: "UpdateVirtualNode",
    description: "Updates an existing virtual node in a specified service mesh.",
    method: "PUT",
    path: "/meshes/{meshName}/virtualNodes/{virtualNodeName}",
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      ...virtualNodeNameParams,
      spec: virtualNodeSpecSchema,
    }),
    handler: (input, client) => client.updateVirtualNode(input as UpdateVirtualNodeInput),
  }),
  defineTool({
    name: "DeleteVirtualRouter",
    description: "Deletes an existing virtual router after its routes are removed.",
    method: "DELETE",
    path: "/meshes/{meshName}/virtualRouters/{virtualRouterName}",
    inputSchema: z.object(virtualRouterNameParams),
    handler: (input, client) => client.deleteVirtualRouter(input as VirtualRouterNameInput),
  }),
  defineTool({
    name: "DescribeVirtualRouter",
    description: "Describes an existing virtual router.",
    method: "GET",
    path: "/meshes/{meshName}/virtualRouters/{virtualRouterName}",
    inputSchema: z.object(virtualRouterNameParams),
    handler: (input, client) => client.describeVirtualRouter(input as VirtualRouterNameInput),
  }),
  defineTool({
    name: "UpdateVirtualRouter",
    description: "Updates an existing virtual router in a specified service mesh.",
    method: "PUT",
    path: "/meshes/{meshName}/virtualRouters/{virtualRouterName}",
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      ...virtualRouterNameParams,
      spec: virtualRouterSpecSchema,
    }),
    handler: (input, client) => client.updateVirtualRouter(input as UpdateVirtualRouterInput),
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
