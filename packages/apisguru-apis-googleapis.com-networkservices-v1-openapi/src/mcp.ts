/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Network Services API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link NetworkServicesClient}.
 */
import { z } from "zod";
import { NetworkServicesClient } from "./client";

/** A single MCP tool exposing one Network Services operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NetworkServicesClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: NetworkServicesClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives validated
 * input, while the exported tool re-validates untrusted arguments.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: NetworkServicesClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(3)
  .max(1024)
  .regex(/^[A-Za-z0-9._~/-]+$/, "Resource names may only contain letters, digits, '.', '_', '~', '/' and '-'")
  .refine((value) => !value.split("/").some((segment) => segment === ".." || segment === "."), {
    message: "Resource names must not contain '.' or '..' segments",
  })
  .describe("Google Cloud resource name, e.g. projects/my-project/locations/global/tlsRoutes/r1");

const parentName = resourceName.describe("Parent resource, e.g. projects/my-project/locations/global");

const pageSize = z.number().int().min(1).max(1000).optional().describe("Maximum results per page");
const pageToken = z.string().min(1).optional().describe("Continuation token from a previous response");
const filter = z.string().optional().describe("Filter expression (AIP-160 syntax)");
const orderBy = z.string().optional().describe("Ordering hint for the results");

const listFields = { filter, orderBy, pageSize, pageToken };

const labels = z.record(z.string(), z.string()).optional().describe("Resource label tags");
const description = z.string().max(1024).optional().describe("Free-text resource description");

const tlsRouteBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    meshes: z.array(z.string()).optional(),
    gateways: z.array(z.string()).optional(),
    rules: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough()
  .describe("TlsRoute resource payload");

const tcpRouteBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    meshes: z.array(z.string()).optional(),
    gateways: z.array(z.string()).optional(),
    rules: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough()
  .describe("TcpRoute resource payload");

const httpRouteBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    meshes: z.array(z.string()).optional(),
    gateways: z.array(z.string()).optional(),
    hostnames: z.array(z.string()).optional(),
    rules: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough()
  .describe("HttpRoute resource payload");

const grpcRouteBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    meshes: z.array(z.string()).optional(),
    gateways: z.array(z.string()).optional(),
    hostnames: z.array(z.string()).optional(),
    rules: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough()
  .describe("GrpcRoute resource payload");

const meshBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    interceptionPort: z.number().int().min(1).max(65535).optional(),
    envoyHeaders: z.enum(["ENVOY_HEADERS_UNSPECIFIED", "NONE", "DEBUG_HEADERS"]).optional(),
  })
  .passthrough()
  .describe("Mesh resource payload");

const gatewayBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    addresses: z.array(z.string()).optional(),
    certificateUrls: z.array(z.string()).optional(),
    ports: z.array(z.number().int().min(1).max(65535)).optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "OPEN_MESH", "SECURE_WEB_GATEWAY"]).optional(),
    scope: z.string().optional(),
    network: z.string().optional(),
    subnetwork: z.string().optional(),
    serverTlsPolicy: z.string().optional(),
    gatewaySecurityPolicy: z.string().optional(),
    ipVersion: z.enum(["IP_VERSION_UNSPECIFIED", "IPV4", "IPV6"]).optional(),
    envoyHeaders: z.enum(["ENVOY_HEADERS_UNSPECIFIED", "NONE", "DEBUG_HEADERS"]).optional(),
  })
  .passthrough()
  .describe("Gateway resource payload");

const endpointPolicyBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    type: z.enum(["ENDPOINT_POLICY_TYPE_UNSPECIFIED", "SIDECAR_PROXY", "GRPC_SERVER"]).optional(),
    authorizationPolicy: z.string().optional(),
    clientTlsPolicy: z.string().optional(),
    serverTlsPolicy: z.string().optional(),
    endpointMatcher: z.record(z.string(), z.unknown()).optional(),
    trafficPortSelector: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough()
  .describe("EndpointPolicy resource payload");

const serviceBindingBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    service: z.string().optional(),
  })
  .passthrough()
  .describe("ServiceBinding resource payload");

const serviceLbPolicyBody = z
  .object({
    name: z.string().optional(),
    description,
    labels,
    loadBalancingAlgorithm: z
      .enum([
        "LOAD_BALANCING_ALGORITHM_UNSPECIFIED",
        "SPRAY_TO_WORLD",
        "SPRAY_TO_REGION",
        "WATERFALL_BY_REGION",
        "WATERFALL_BY_ZONE",
      ])
      .optional(),
    failoverConfig: z.record(z.string(), z.unknown()).optional(),
    autoCapacityDrain: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough()
  .describe("ServiceLbPolicy resource payload");

const lbRouteExtensionBody = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    labels,
    extensionChains: z.array(z.record(z.string(), z.unknown())).optional(),
    forwardingRules: z.array(z.string()).optional(),
    loadBalancingScheme: z
      .enum(["LOAD_BALANCING_SCHEME_UNSPECIFIED", "INTERNAL_MANAGED", "EXTERNAL_MANAGED"])
      .optional(),
  })
  .passthrough()
  .describe("LbRouteExtension resource payload");

const lbTrafficExtensionBody = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    labels,
    extensionChains: z.array(z.record(z.string(), z.unknown())).optional(),
    forwardingRules: z.array(z.string()).optional(),
    loadBalancingScheme: z
      .enum(["LOAD_BALANCING_SCHEME_UNSPECIFIED", "INTERNAL_MANAGED", "EXTERNAL_MANAGED"])
      .optional(),
  })
  .passthrough()
  .describe("LbTrafficExtension resource payload");

const requestId = z.string().uuid().optional().describe("Idempotent request identifier (UUID)");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "tls_routes_delete",
    description: "Deletes a single TlsRoute.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, requestId }).strict(),
    handler: (input, client) => client.deleteTlsRoute(input.name, { requestId: input.requestId }),
  }),
  defineTool({
    name: "tls_routes_get",
    description: "Gets details of a single TlsRoute.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.getTlsRoute(input.name),
  }),
  defineTool({
    name: "tls_routes_patch",
    description: "Updates the parameters of a single TlsRoute.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: resourceName, updateMask: z.string().optional(), body: tlsRouteBody })
      .strict(),
    handler: (input, client) => client.updateTlsRoute(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "locations_list",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listLocations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "operations_list",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listOperations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "operations_cancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, {}),
  }),
  defineTool({
    name: "endpoint_policies_list",
    description: "Lists EndpointPolicies in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/endpointPolicies",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listEndpointPolicies(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "endpoint_policies_create",
    description: "Creates a new EndpointPolicy in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/endpointPolicies",
    inputSchema: z
      .object({ parent: parentName, endpointPolicyId: z.string().optional(), body: endpointPolicyBody })
      .strict(),
    handler: (input, client) =>
      client.createEndpointPolicy(input.parent, input.body, { endpointPolicyId: input.endpointPolicyId }),
  }),
  defineTool({
    name: "gateways_list",
    description: "Lists Gateways in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/gateways",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listGateways(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "gateways_create",
    description: "Creates a new Gateway in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/gateways",
    inputSchema: z.object({ parent: parentName, gatewayId: z.string().optional(), body: gatewayBody }).strict(),
    handler: (input, client) => client.createGateway(input.parent, input.body, { gatewayId: input.gatewayId }),
  }),
  defineTool({
    name: "grpc_routes_list",
    description: "Lists GrpcRoutes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/grpcRoutes",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listGrpcRoutes(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "grpc_routes_create",
    description: "Creates a new GrpcRoute in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/grpcRoutes",
    inputSchema: z.object({ parent: parentName, grpcRouteId: z.string().optional(), body: grpcRouteBody }).strict(),
    handler: (input, client) => client.createGrpcRoute(input.parent, input.body, { grpcRouteId: input.grpcRouteId }),
  }),
  defineTool({
    name: "http_routes_list",
    description: "Lists HttpRoutes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/httpRoutes",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listHttpRoutes(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "http_routes_create",
    description: "Creates a new HttpRoute in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/httpRoutes",
    inputSchema: z.object({ parent: parentName, httpRouteId: z.string().optional(), body: httpRouteBody }).strict(),
    handler: (input, client) => client.createHttpRoute(input.parent, input.body, { httpRouteId: input.httpRouteId }),
  }),
  defineTool({
    name: "lb_route_extensions_list",
    description: "Lists LbRouteExtension resources in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/lbRouteExtensions",
    inputSchema: z.object({ parent: parentName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listLbRouteExtensions(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "lb_route_extensions_create",
    description: "Creates a new LbRouteExtension resource in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/lbRouteExtensions",
    inputSchema: z
      .object({
        parent: parentName,
        lbRouteExtensionId: z.string().optional(),
        requestId,
        body: lbRouteExtensionBody,
      })
      .strict(),
    handler: (input, client) =>
      client.createLbRouteExtension(input.parent, input.body, {
        lbRouteExtensionId: input.lbRouteExtensionId,
        requestId: input.requestId,
      }),
  }),
  defineTool({
    name: "lb_traffic_extensions_list",
    description: "Lists LbTrafficExtension resources in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/lbTrafficExtensions",
    inputSchema: z.object({ parent: parentName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listLbTrafficExtensions(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "lb_traffic_extensions_create",
    description: "Creates a new LbTrafficExtension resource in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/lbTrafficExtensions",
    inputSchema: z
      .object({
        parent: parentName,
        lbTrafficExtensionId: z.string().optional(),
        requestId,
        body: lbTrafficExtensionBody,
      })
      .strict(),
    handler: (input, client) =>
      client.createLbTrafficExtension(input.parent, input.body, {
        lbTrafficExtensionId: input.lbTrafficExtensionId,
        requestId: input.requestId,
      }),
  }),
  defineTool({
    name: "meshes_list",
    description: "Lists Meshes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/meshes",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listMeshes(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "meshes_create",
    description: "Creates a new Mesh in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/meshes",
    inputSchema: z.object({ parent: parentName, meshId: z.string().optional(), body: meshBody }).strict(),
    handler: (input, client) => client.createMesh(input.parent, input.body, { meshId: input.meshId }),
  }),
  defineTool({
    name: "service_bindings_list",
    description: "Lists ServiceBindings in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/serviceBindings",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listServiceBindings(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "service_bindings_create",
    description: "Creates a new ServiceBinding in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/serviceBindings",
    inputSchema: z
      .object({ parent: parentName, serviceBindingId: z.string().optional(), body: serviceBindingBody })
      .strict(),
    handler: (input, client) =>
      client.createServiceBinding(input.parent, input.body, { serviceBindingId: input.serviceBindingId }),
  }),
  defineTool({
    name: "service_lb_policies_list",
    description: "Lists ServiceLbPolicies in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/serviceLbPolicies",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listServiceLbPolicies(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "service_lb_policies_create",
    description: "Creates a new ServiceLbPolicy in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/serviceLbPolicies",
    inputSchema: z
      .object({ parent: parentName, serviceLbPolicyId: z.string().optional(), body: serviceLbPolicyBody })
      .strict(),
    handler: (input, client) =>
      client.createServiceLbPolicy(input.parent, input.body, { serviceLbPolicyId: input.serviceLbPolicyId }),
  }),
  defineTool({
    name: "tcp_routes_list",
    description: "Lists TcpRoutes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/tcpRoutes",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listTcpRoutes(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "tcp_routes_create",
    description: "Creates a new TcpRoute in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/tcpRoutes",
    inputSchema: z.object({ parent: parentName, tcpRouteId: z.string().optional(), body: tcpRouteBody }).strict(),
    handler: (input, client) => client.createTcpRoute(input.parent, input.body, { tcpRouteId: input.tcpRouteId }),
  }),
  defineTool({
    name: "tls_routes_list",
    description: "Lists TlsRoutes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/tlsRoutes",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listTlsRoutes(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "tls_routes_create",
    description: "Creates a new TlsRoute in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/tlsRoutes",
    inputSchema: z.object({ parent: parentName, tlsRouteId: z.string().optional(), body: tlsRouteBody }).strict(),
    handler: (input, client) => client.createTlsRoute(input.parent, input.body, { tlsRouteId: input.tlsRouteId }),
  }),
  defineTool({
    name: "iam_policy_get",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, {
        "options.requestedPolicyVersion": input["options.requestedPolicyVersion"],
      }),
  }),
  defineTool({
    name: "iam_policy_set",
    description: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z
          .object({
            policy: z.record(z.string(), z.unknown()).optional(),
            updateMask: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "iam_permissions_test",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z.object({ permissions: z.array(z.string().min(1)).min(1) }).strict(),
      })
      .strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: NetworkServicesClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
