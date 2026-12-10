import { z } from "zod";
import {
  ApiError,
  NetworkServicesClient,
  type ClientOptions,
  type JsonObject,
  type PageParams,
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

/** Semantic MCP server exposing every operation of the Network Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-networkservices-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const parentField = z
  .string()
  .min(1)
  .describe("Resource parent, e.g. projects/my-project/locations/global");
const nameField = z
  .string()
  .min(1)
  .describe("Fully qualified resource name, e.g. projects/p/locations/global/meshes/m");
const resourceField = z
  .string()
  .min(1)
  .describe("Resource name the IAM operation targets");
const pageSizeField = z.number().int().min(1).optional().describe("Maximum number of results per page");
const pageTokenField = z
  .string()
  .min(1)
  .optional()
  .describe("next_page_token from the previous response");
const filterField = z.string().optional().describe("AIP-160 filter expression");
const orderByField = z.string().optional().describe("Hint for how to order the results");
const requestIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Idempotency UUID so retried requests are not duplicated");
const bodyField = z.record(z.unknown()).describe("JSON request body of the Google resource");

function strictSchema<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape, "strict"> {
  return z.object(shape).strict();
}

function page(input: {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}): PageParams {
  return {
    filter: input.filter,
    orderBy: input.orderBy,
    pageSize: input.pageSize,
    pageToken: input.pageToken,
  };
}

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

const listPageSchema = strictSchema({
  parent: parentField,
  pageSize: pageSizeField,
  pageToken: pageTokenField,
});

const listFilteredSchema = strictSchema({
  parent: parentField,
  filter: filterField,
  orderBy: orderByField,
  pageSize: pageSizeField,
  pageToken: pageTokenField,
});

function createSchema(idField: string, withRequestId: boolean): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {
    parent: parentField,
    [idField]: z.string().min(1).optional().describe("User-provided ID of the resource to create"),
    body: bodyField,
  };
  if (withRequestId) {
    shape.requestId = requestIdField;
  }
  return strictSchema(shape);
}

const deleteSchema = strictSchema({ name: nameField, requestId: requestIdField });
const getSchema = strictSchema({ name: nameField });
const patchSchema = strictSchema({
  name: nameField,
  body: bodyField,
  updateMask: z.string().optional().describe("Comma separated field mask of fields to overwrite"),
});
const cancelSchema = strictSchema({ name: nameField, body: bodyField.optional() });
const locationsListSchema = strictSchema({
  name: nameField,
  filter: filterField,
  pageSize: pageSizeField,
  pageToken: pageTokenField,
});
const operationsListSchema = strictSchema({
  name: nameField,
  filter: filterField,
  pageSize: pageSizeField,
  pageToken: pageTokenField,
});
const getIamPolicySchema = strictSchema({
  resource: resourceField,
  requestedPolicyVersion: z
    .number()
    .int()
    .min(0)
    .max(3)
    .optional()
    .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
});
const setIamPolicySchema = strictSchema({ resource: resourceField, body: bodyField });
const testIamPermissionsSchema = strictSchema({ resource: resourceField, body: bodyField });

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkServicesClient): readonly McpTool[] {
  return [
    {
      name: "delete_tls_route",
      description: "Deletes a single TlsRoute (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "networkservices.projects.locations.tlsRoutes.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (q) => client.tlsRoutesDelete(q.name, { requestId: q.requestId })),
    },
    {
      name: "get_tls_route",
      description: "Gets details of a single TlsRoute (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "networkservices.projects.locations.tlsRoutes.get",
      inputSchema: getSchema,
      handler: (input) => run(getSchema, input, async (q) => client.tlsRoutesGet(q.name)),
    },
    {
      name: "patch_tls_route",
      description: "Updates the parameters of a single TlsRoute (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "networkservices.projects.locations.tlsRoutes.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (q) =>
          client.tlsRoutesPatch(q.name, q.body as JsonObject, { updateMask: q.updateMask })
        ),
    },
    {
      name: "list_locations",
      description: "Lists the supported locations for the service (GET /v1beta1/{name}/locations).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "networkservices.projects.locations.list",
      inputSchema: locationsListSchema,
      handler: (input) => run(locationsListSchema, input, async (q) => client.locationsList(q.name, page(q))),
    },
    {
      name: "list_operations",
      description: "Lists long-running operations for a resource (GET /v1beta1/{name}/operations).",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "networkservices.projects.locations.operations.list",
      inputSchema: operationsListSchema,
      handler: (input) => run(operationsListSchema, input, async (q) => client.operationsList(q.name, page(q))),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1beta1/{name}:cancel).",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "networkservices.projects.locations.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (q) => client.operationsCancel(q.name, (q.body ?? {}) as JsonObject)),
    },
    {
      name: "list_endpoint_policies",
      description: "Lists EndpointPolicies in a project and location (GET /v1beta1/{parent}/endpointPolicies).",
      method: "GET",
      path: "/v1beta1/{parent}/endpointPolicies",
      operationId: "networkservices.projects.locations.endpointPolicies.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.endpointPoliciesList(q.parent, page(q))),
    },
    {
      name: "create_endpoint_policy",
      description: "Creates a new EndpointPolicy (POST /v1beta1/{parent}/endpointPolicies).",
      method: "POST",
      path: "/v1beta1/{parent}/endpointPolicies",
      operationId: "networkservices.projects.locations.endpointPolicies.create",
      inputSchema: createSchema("endpointPolicyId", false),
      handler: (input) =>
        run(createSchema("endpointPolicyId", false), input, async (q) =>
          client.endpointPoliciesCreate(q.parent, q.body as JsonObject, {
            endpointPolicyId: q.endpointPolicyId as string | undefined,
          })
        ),
    },
    {
      name: "list_gateways",
      description: "Lists Gateways in a project and location (GET /v1beta1/{parent}/gateways).",
      method: "GET",
      path: "/v1beta1/{parent}/gateways",
      operationId: "networkservices.projects.locations.gateways.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.gatewaysList(q.parent, page(q))),
    },
    {
      name: "create_gateway",
      description: "Creates a new Gateway (POST /v1beta1/{parent}/gateways).",
      method: "POST",
      path: "/v1beta1/{parent}/gateways",
      operationId: "networkservices.projects.locations.gateways.create",
      inputSchema: createSchema("gatewayId", false),
      handler: (input) =>
        run(createSchema("gatewayId", false), input, async (q) =>
          client.gatewaysCreate(q.parent, q.body as JsonObject, {
            gatewayId: q.gatewayId as string | undefined,
          })
        ),
    },
    {
      name: "list_grpc_routes",
      description: "Lists GrpcRoutes in a project and location (GET /v1beta1/{parent}/grpcRoutes).",
      method: "GET",
      path: "/v1beta1/{parent}/grpcRoutes",
      operationId: "networkservices.projects.locations.grpcRoutes.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.grpcRoutesList(q.parent, page(q))),
    },
    {
      name: "create_grpc_route",
      description: "Creates a new GrpcRoute (POST /v1beta1/{parent}/grpcRoutes).",
      method: "POST",
      path: "/v1beta1/{parent}/grpcRoutes",
      operationId: "networkservices.projects.locations.grpcRoutes.create",
      inputSchema: createSchema("grpcRouteId", false),
      handler: (input) =>
        run(createSchema("grpcRouteId", false), input, async (q) =>
          client.grpcRoutesCreate(q.parent, q.body as JsonObject, {
            grpcRouteId: q.grpcRouteId as string | undefined,
          })
        ),
    },
    {
      name: "list_http_routes",
      description: "Lists HttpRoutes in a project and location (GET /v1beta1/{parent}/httpRoutes).",
      method: "GET",
      path: "/v1beta1/{parent}/httpRoutes",
      operationId: "networkservices.projects.locations.httpRoutes.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.httpRoutesList(q.parent, page(q))),
    },
    {
      name: "create_http_route",
      description: "Creates a new HttpRoute (POST /v1beta1/{parent}/httpRoutes).",
      method: "POST",
      path: "/v1beta1/{parent}/httpRoutes",
      operationId: "networkservices.projects.locations.httpRoutes.create",
      inputSchema: createSchema("httpRouteId", false),
      handler: (input) =>
        run(createSchema("httpRouteId", false), input, async (q) =>
          client.httpRoutesCreate(q.parent, q.body as JsonObject, {
            httpRouteId: q.httpRouteId as string | undefined,
          })
        ),
    },
    {
      name: "list_lb_route_extensions",
      description: "Lists LbRouteExtension resources (GET /v1beta1/{parent}/lbRouteExtensions).",
      method: "GET",
      path: "/v1beta1/{parent}/lbRouteExtensions",
      operationId: "networkservices.projects.locations.lbRouteExtensions.list",
      inputSchema: listFilteredSchema,
      handler: (input) =>
        run(listFilteredSchema, input, async (q) => client.lbRouteExtensionsList(q.parent, page(q))),
    },
    {
      name: "create_lb_route_extension",
      description: "Creates a new LbRouteExtension resource (POST /v1beta1/{parent}/lbRouteExtensions).",
      method: "POST",
      path: "/v1beta1/{parent}/lbRouteExtensions",
      operationId: "networkservices.projects.locations.lbRouteExtensions.create",
      inputSchema: createSchema("lbRouteExtensionId", true),
      handler: (input) =>
        run(createSchema("lbRouteExtensionId", true), input, async (q) =>
          client.lbRouteExtensionsCreate(q.parent, q.body as JsonObject, {
            lbRouteExtensionId: q.lbRouteExtensionId as string | undefined,
            requestId: q.requestId as string | undefined,
          })
        ),
    },
    {
      name: "list_lb_traffic_extensions",
      description: "Lists LbTrafficExtension resources (GET /v1beta1/{parent}/lbTrafficExtensions).",
      method: "GET",
      path: "/v1beta1/{parent}/lbTrafficExtensions",
      operationId: "networkservices.projects.locations.lbTrafficExtensions.list",
      inputSchema: listFilteredSchema,
      handler: (input) =>
        run(listFilteredSchema, input, async (q) => client.lbTrafficExtensionsList(q.parent, page(q))),
    },
    {
      name: "create_lb_traffic_extension",
      description: "Creates a new LbTrafficExtension resource (POST /v1beta1/{parent}/lbTrafficExtensions).",
      method: "POST",
      path: "/v1beta1/{parent}/lbTrafficExtensions",
      operationId: "networkservices.projects.locations.lbTrafficExtensions.create",
      inputSchema: createSchema("lbTrafficExtensionId", true),
      handler: (input) =>
        run(createSchema("lbTrafficExtensionId", true), input, async (q) =>
          client.lbTrafficExtensionsCreate(q.parent, q.body as JsonObject, {
            lbTrafficExtensionId: q.lbTrafficExtensionId as string | undefined,
            requestId: q.requestId as string | undefined,
          })
        ),
    },
    {
      name: "list_meshes",
      description: "Lists Meshes in a project and location (GET /v1beta1/{parent}/meshes).",
      method: "GET",
      path: "/v1beta1/{parent}/meshes",
      operationId: "networkservices.projects.locations.meshes.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.meshesList(q.parent, page(q))),
    },
    {
      name: "create_mesh",
      description: "Creates a new Mesh (POST /v1beta1/{parent}/meshes).",
      method: "POST",
      path: "/v1beta1/{parent}/meshes",
      operationId: "networkservices.projects.locations.meshes.create",
      inputSchema: createSchema("meshId", false),
      handler: (input) =>
        run(createSchema("meshId", false), input, async (q) =>
          client.meshesCreate(q.parent, q.body as JsonObject, {
            meshId: q.meshId as string | undefined,
          })
        ),
    },
    {
      name: "list_service_bindings",
      description: "Lists ServiceBindings in a project and location (GET /v1beta1/{parent}/serviceBindings).",
      method: "GET",
      path: "/v1beta1/{parent}/serviceBindings",
      operationId: "networkservices.projects.locations.serviceBindings.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.serviceBindingsList(q.parent, page(q))),
    },
    {
      name: "create_service_binding",
      description: "Creates a new ServiceBinding (POST /v1beta1/{parent}/serviceBindings).",
      method: "POST",
      path: "/v1beta1/{parent}/serviceBindings",
      operationId: "networkservices.projects.locations.serviceBindings.create",
      inputSchema: createSchema("serviceBindingId", false),
      handler: (input) =>
        run(createSchema("serviceBindingId", false), input, async (q) =>
          client.serviceBindingsCreate(q.parent, q.body as JsonObject, {
            serviceBindingId: q.serviceBindingId as string | undefined,
          })
        ),
    },
    {
      name: "list_service_lb_policies",
      description: "Lists ServiceLbPolicies in a project and location (GET /v1beta1/{parent}/serviceLbPolicies).",
      method: "GET",
      path: "/v1beta1/{parent}/serviceLbPolicies",
      operationId: "networkservices.projects.locations.serviceLbPolicies.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.serviceLbPoliciesList(q.parent, page(q))),
    },
    {
      name: "create_service_lb_policy",
      description: "Creates a new ServiceLbPolicy (POST /v1beta1/{parent}/serviceLbPolicies).",
      method: "POST",
      path: "/v1beta1/{parent}/serviceLbPolicies",
      operationId: "networkservices.projects.locations.serviceLbPolicies.create",
      inputSchema: createSchema("serviceLbPolicyId", false),
      handler: (input) =>
        run(createSchema("serviceLbPolicyId", false), input, async (q) =>
          client.serviceLbPoliciesCreate(q.parent, q.body as JsonObject, {
            serviceLbPolicyId: q.serviceLbPolicyId as string | undefined,
          })
        ),
    },
    {
      name: "list_tcp_routes",
      description: "Lists TcpRoutes in a project and location (GET /v1beta1/{parent}/tcpRoutes).",
      method: "GET",
      path: "/v1beta1/{parent}/tcpRoutes",
      operationId: "networkservices.projects.locations.tcpRoutes.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.tcpRoutesList(q.parent, page(q))),
    },
    {
      name: "create_tcp_route",
      description: "Creates a new TcpRoute (POST /v1beta1/{parent}/tcpRoutes).",
      method: "POST",
      path: "/v1beta1/{parent}/tcpRoutes",
      operationId: "networkservices.projects.locations.tcpRoutes.create",
      inputSchema: createSchema("tcpRouteId", false),
      handler: (input) =>
        run(createSchema("tcpRouteId", false), input, async (q) =>
          client.tcpRoutesCreate(q.parent, q.body as JsonObject, {
            tcpRouteId: q.tcpRouteId as string | undefined,
          })
        ),
    },
    {
      name: "list_tls_routes",
      description: "Lists TlsRoutes in a project and location (GET /v1beta1/{parent}/tlsRoutes).",
      method: "GET",
      path: "/v1beta1/{parent}/tlsRoutes",
      operationId: "networkservices.projects.locations.tlsRoutes.list",
      inputSchema: listPageSchema,
      handler: (input) => run(listPageSchema, input, async (q) => client.tlsRoutesList(q.parent, page(q))),
    },
    {
      name: "create_tls_route",
      description: "Creates a new TlsRoute (POST /v1beta1/{parent}/tlsRoutes).",
      method: "POST",
      path: "/v1beta1/{parent}/tlsRoutes",
      operationId: "networkservices.projects.locations.tlsRoutes.create",
      inputSchema: createSchema("tlsRouteId", false),
      handler: (input) =>
        run(createSchema("tlsRouteId", false), input, async (q) =>
          client.tlsRoutesCreate(q.parent, q.body as JsonObject, {
            tlsRouteId: q.tlsRouteId as string | undefined,
          })
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the IAM access control policy for a resource (GET /v1beta1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "networkservices.projects.locations.serviceLbPolicies.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (q) =>
          client.serviceLbPoliciesGetIamPolicy(q.resource, {
            requestedPolicyVersion: q.requestedPolicyVersion,
          })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the IAM policy on a resource (POST /v1beta1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "networkservices.projects.locations.serviceLbPolicies.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (q) =>
          client.serviceLbPoliciesSetIamPolicy(q.resource, q.body as JsonObject)
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Returns the caller's permissions on a resource (POST /v1beta1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "networkservices.projects.locations.serviceLbPolicies.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (q) =>
          client.serviceLbPoliciesTestIamPermissions(q.resource, q.body as JsonObject)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkServicesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkServicesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkServicesClient());

export type { ClientOptions };
