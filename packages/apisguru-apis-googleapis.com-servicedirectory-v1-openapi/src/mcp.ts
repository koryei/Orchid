import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Empty,
  type Endpoint,
  type GoogleCommonParams,
  type ListEndpointsResponse,
  type ListLocationsResponse,
  type ListNamespacesResponse,
  type ListServicesResponse,
  type Namespace,
  type Policy,
  type ResolveServiceResponse,
  type Service,
  type TestIamPermissionsResponse,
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

/** Semantic MCP server exposing every operation of the Service Directory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-servicedirectory-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token query parameter."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Selector specifying which fields to include in a partial response."),
    key: z.string().min(1).optional().describe("API key of the calling project."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns the response with indentation."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Arbitrary string identifying the end user for quota purposes."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media uploads."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads."),
  })
  .strict();

const listFields = {
  filter: z.string().optional().describe("AIP-160 filter expression narrowing the results."),
  orderBy: z.string().optional().describe("AIP-132 ordering expression for the results."),
  pageSize: z.number().int().min(0).optional().describe("Maximum number of results to return."),
  pageToken: z
    .string()
    .optional()
    .describe("next_page_token value from a previous list response."),
};

const endpointSchema = z
  .object({
    name: z.string().optional().describe("Immutable resource name of the endpoint."),
    address: z.string().max(45).optional().describe("An IPv4 or IPv6 address for the endpoint."),
    port: z.number().int().min(0).max(65535).optional().describe("Port number of the endpoint."),
    annotations: z
      .record(z.string())
      .optional()
      .describe("Annotation key/value metadata consumed by service clients."),
    network: z.string().optional().describe("Immutable Compute Engine network of the endpoint."),
    uid: z.string().optional().describe("Output only globally unique identifier (UUID4)."),
  })
  .strict();

const namespaceSchema = z
  .object({
    name: z.string().optional().describe("Immutable resource name of the namespace."),
    labels: z.record(z.string()).optional().describe("Resource labels associated with the namespace."),
    uid: z.string().optional().describe("Output only globally unique identifier (UUID4)."),
  })
  .strict();

const serviceSchema = z
  .object({
    name: z.string().optional().describe("Immutable resource name of the service."),
    annotations: z
      .record(z.string())
      .optional()
      .describe("Annotation key/value metadata consumed by service clients."),
    endpoints: z.array(endpointSchema).optional().describe("Output only endpoints of the service."),
    uid: z.string().optional().describe("Output only globally unique identifier (UUID4)."),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Policy format version (0, 1 or 3)."),
    etag: z.string().optional().describe("Opaque optimistic-concurrency token."),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional().describe("IAM role assigned to the members."),
            members: z.array(z.string()).optional().describe("Principals granted the role."),
            condition: z
              .object({
                title: z.string().optional(),
                description: z.string().optional(),
                expression: z.string().optional(),
                location: z.string().optional(),
              })
              .strict()
              .optional()
              .describe("Condition gating the binding."),
          })
          .strict()
      )
      .optional()
      .describe("List of role bindings."),
  })
  .strict();

function withCommon<S extends z.ZodRawShape>(shape: S): z.ZodObject<S & typeof commonSchema.shape> {
  return z.object({ ...shape, ...commonSchema.shape }).strict();
}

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

function commonOf(parsed: z.infer<typeof commonSchema>): GoogleCommonParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

const nameOnlySchema = withCommon({ name: z.string().min(1).describe("Resource name of the endpoint.") });

const updateEndpointSchema = withCommon({
  name: z.string().min(1).describe("Resource name of the endpoint to update."),
  updateMask: z
    .string()
    .min(1)
    .optional()
    .describe("Comma separated list of fields to be updated in this request."),
  endpoint: endpointSchema.describe("Endpoint body with the new field values."),
});

const listLocationsSchema = withCommon({
  name: z.string().min(1).describe("The resource that owns the locations collection."),
  ...listFields,
});

const resolveServiceSchema = withCommon({
  name: z.string().min(1).describe("Resource name of the service to resolve."),
  endpointFilter: z
    .string()
    .optional()
    .describe("AIP-160 filter applied to the endpoints of the resolved service."),
  maxEndpoints: z
    .number()
    .int()
    .min(0)
    .max(100)
    .optional()
    .describe("Maximum number of endpoints to return (default 25, maximum 100)."),
});

const listEndpointsSchema = withCommon({
  parent: z.string().min(1).describe("Resource name of the service whose endpoints are listed."),
  ...listFields,
});

const createEndpointSchema = withCommon({
  parent: z.string().min(1).describe("Resource name of the service the endpoint provides."),
  endpointId: z
    .string()
    .min(1)
    .max(63)
    .optional()
    .describe("RFC1035 compliant resource id of the new endpoint."),
  endpoint: endpointSchema.describe("Endpoint to create."),
});

const listNamespacesSchema = withCommon({
  parent: z.string().min(1).describe("Resource name of the project and location."),
  ...listFields,
});

const createNamespaceSchema = withCommon({
  parent: z.string().min(1).describe("Resource name of the project and location."),
  namespaceId: z
    .string()
    .min(1)
    .max(63)
    .optional()
    .describe("RFC1035 compliant resource id of the new namespace."),
  namespace: namespaceSchema.describe("Namespace to create."),
});

const listServicesSchema = withCommon({
  parent: z.string().min(1).describe("Resource name of the namespace whose services are listed."),
  ...listFields,
});

const createServiceSchema = withCommon({
  parent: z.string().min(1).describe("Resource name of the namespace the service belongs to."),
  serviceId: z
    .string()
    .min(1)
    .max(63)
    .optional()
    .describe("RFC1035 compliant resource id of the new service."),
  service: serviceSchema.describe("Service to create."),
});

const getIamPolicySchema = withCommon({
  resource: z.string().min(1).describe("Resource whose IAM policy is requested."),
  requestedPolicyVersion: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Maximum policy version used to format the returned policy."),
});

const setIamPolicySchema = withCommon({
  resource: z.string().min(1).describe("Resource whose IAM policy is specified."),
  policy: policySchema.describe("Complete policy to apply to the resource."),
});

const testIamPermissionsSchema = withCommon({
  resource: z.string().min(1).describe("Resource whose permissions are checked."),
  permissions: z.array(z.string().min(1)).min(1).describe("Permissions to check for the resource."),
});

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_endpoint",
      description: "Deletes an endpoint from a service with DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Empty> =>
          client.deleteEndpoint(parsed.name, commonOf(parsed))
        ),
    },
    {
      name: "get_endpoint",
      description: "Gets a single endpoint by resource name with GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.get",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Endpoint> =>
          client.getEndpoint(parsed.name, commonOf(parsed))
        ),
    },
    {
      name: "update_endpoint",
      description: "Updates an endpoint, applying updateMask, with PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.patch",
      inputSchema: updateEndpointSchema,
      handler: (input) =>
        run(updateEndpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.updateEndpoint(parsed.name, parsed.endpoint, parsed.updateMask, commonOf(parsed))
        ),
    },
    {
      name: "list_locations",
      description:
        "Lists information about the supported locations for this service with GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "servicedirectory.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations(parsed.name, listOf(parsed), commonOf(parsed))
        ),
    },
    {
      name: "resolve_service",
      description:
        "Returns a service and its associated endpoints with POST /v1/{name}:resolve.",
      method: "POST",
      path: "/v1/{name}:resolve",
      operationId: "servicedirectory.projects.locations.namespaces.services.resolve",
      inputSchema: resolveServiceSchema,
      handler: (input) =>
        run(resolveServiceSchema, input, async (parsed): Promise<ResolveServiceResponse> =>
          client.resolveService(
            parsed.name,
            { endpointFilter: parsed.endpointFilter, maxEndpoints: parsed.maxEndpoints },
            commonOf(parsed)
          )
        ),
    },
    {
      name: "list_endpoints",
      description: "Lists all endpoints of a service with GET /v1/{parent}/endpoints.",
      method: "GET",
      path: "/v1/{parent}/endpoints",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.list",
      inputSchema: listEndpointsSchema,
      handler: (input) =>
        run(listEndpointsSchema, input, async (parsed): Promise<ListEndpointsResponse> =>
          client.listEndpoints(parsed.parent, listOf(parsed), commonOf(parsed))
        ),
    },
    {
      name: "create_endpoint",
      description: "Creates an endpoint and returns it with POST /v1/{parent}/endpoints.",
      method: "POST",
      path: "/v1/{parent}/endpoints",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.create",
      inputSchema: createEndpointSchema,
      handler: (input) =>
        run(createEndpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.createEndpoint(parsed.parent, parsed.endpoint, parsed.endpointId, commonOf(parsed))
        ),
    },
    {
      name: "list_namespaces",
      description: "Lists all namespaces of a project location with GET /v1/{parent}/namespaces.",
      method: "GET",
      path: "/v1/{parent}/namespaces",
      operationId: "servicedirectory.projects.locations.namespaces.list",
      inputSchema: listNamespacesSchema,
      handler: (input) =>
        run(listNamespacesSchema, input, async (parsed): Promise<ListNamespacesResponse> =>
          client.listNamespaces(parsed.parent, listOf(parsed), commonOf(parsed))
        ),
    },
    {
      name: "create_namespace",
      description: "Creates a namespace and returns it with POST /v1/{parent}/namespaces.",
      method: "POST",
      path: "/v1/{parent}/namespaces",
      operationId: "servicedirectory.projects.locations.namespaces.create",
      inputSchema: createNamespaceSchema,
      handler: (input) =>
        run(createNamespaceSchema, input, async (parsed): Promise<Namespace> =>
          client.createNamespace(parsed.parent, parsed.namespace, parsed.namespaceId, commonOf(parsed))
        ),
    },
    {
      name: "list_services",
      description: "Lists all services of a namespace with GET /v1/{parent}/services.",
      method: "GET",
      path: "/v1/{parent}/services",
      operationId: "servicedirectory.projects.locations.namespaces.services.list",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(listServicesSchema, input, async (parsed): Promise<ListServicesResponse> =>
          client.listServices(parsed.parent, listOf(parsed), commonOf(parsed))
        ),
    },
    {
      name: "create_service",
      description: "Creates a service and returns it with POST /v1/{parent}/services.",
      method: "POST",
      path: "/v1/{parent}/services",
      operationId: "servicedirectory.projects.locations.namespaces.services.create",
      inputSchema: createServiceSchema,
      handler: (input) =>
        run(createServiceSchema, input, async (parsed): Promise<Service> =>
          client.createService(parsed.parent, parsed.service, parsed.serviceId, commonOf(parsed))
        ),
    },
    {
      name: "get_iam_policy",
      description:
        "Gets the IAM policy of a namespace or service with POST /v1/{resource}:getIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "servicedirectory.projects.locations.namespaces.services.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(
            parsed.resource,
            {
              options:
                parsed.requestedPolicyVersion === undefined
                  ? undefined
                  : { requestedPolicyVersion: parsed.requestedPolicyVersion },
            },
            commonOf(parsed)
          )
        ),
    },
    {
      name: "set_iam_policy",
      description:
        "Sets the IAM policy of a namespace or service with POST /v1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "servicedirectory.projects.locations.namespaces.services.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(parsed.resource, { policy: parsed.policy }, commonOf(parsed))
        ),
    },
    {
      name: "test_iam_permissions",
      description:
        "Tests IAM permissions for a namespace or service with POST /v1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "servicedirectory.projects.locations.namespaces.services.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, { permissions: parsed.permissions }, commonOf(parsed))
        ),
    },
  ];
}

interface ListShape {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

function listOf(parsed: ListShape): {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
} {
  return {
    filter: parsed.filter,
    orderBy: parsed.orderBy,
    pageSize: parsed.pageSize,
    pageToken: parsed.pageToken,
  };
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
