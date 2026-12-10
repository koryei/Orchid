import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Endpoint,
  type Namespace,
  type Service,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-servicedirectory-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/p/locations/l/namespaces/n/services/s/endpoints/e");

const commonShape = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().optional().describe("API key overriding the client key"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket, up to 40 characters"),
  accessToken: z.string().optional().describe("OAuth access token"),
  callback: z.string().optional().describe("JSONP callback name"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().optional().describe("Upload protocol"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const endpointSchema = z
  .object({
    name: z.string().optional(),
    address: z.string().max(45).optional().describe("IPv4 or IPv6 address"),
    port: z.number().int().min(0).max(65535).optional(),
    network: z.string().optional(),
    metadata: z.record(z.string(), z.string()).optional(),
    uid: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const namespaceSchema = z
  .object({
    name: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    uid: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const serviceSchema = z
  .object({
    name: z.string().optional(),
    metadata: z.record(z.string(), z.string()).optional(),
    endpoints: z.array(endpointSchema).optional(),
    uid: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const deleteEndpointSchema = z.object({ name: resourceName, ...commonShape }).strict();

const getEndpointSchema = z.object({ name: resourceName, ...commonShape }).strict();

const updateEndpointSchema = z
  .object({
    name: resourceName,
    updateMask: z.string().optional().describe("Fields to be updated"),
    body: endpointSchema.optional(),
    ...commonShape,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: resourceName,
    filter: z.string().optional().describe("Filter such as displayName=tokyo"),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    ...commonShape,
  })
  .strict();

const resolveServiceSchema = z
  .object({
    name: resourceName,
    body: z
      .object({
        endpointFilter: z.string().optional(),
        maxEndpoints: z.number().int().optional(),
      })
      .strict()
      .optional(),
    ...commonShape,
  })
  .strict();

const pagedShape = {
  filter: z.string().optional().describe("AIP-160 filter expression"),
  orderBy: z.string().optional().describe("Ordering expression"),
  pageSize: z.number().int().min(0).optional(),
  pageToken: z.string().optional(),
};

const listEndpointsSchema = z.object({ parent: resourceName, ...pagedShape, ...commonShape }).strict();

const createEndpointSchema = z
  .object({
    parent: resourceName,
    endpointId: z.string().optional(),
    body: endpointSchema.optional(),
    ...commonShape,
  })
  .strict();

const listNamespacesSchema = z.object({ parent: resourceName, ...pagedShape, ...commonShape }).strict();

const createNamespaceSchema = z
  .object({
    parent: resourceName,
    namespaceId: z.string().optional(),
    body: namespaceSchema.optional(),
    ...commonShape,
  })
  .strict();

const listServicesSchema = z.object({ parent: resourceName, ...pagedShape, ...commonShape }).strict();

const createServiceSchema = z
  .object({
    parent: resourceName,
    serviceId: z.string().optional(),
    body: serviceSchema.optional(),
    ...commonShape,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceName,
    body: z
      .object({ options: z.object({ requestedPolicyVersion: z.number().int().optional() }).strict().optional() })
      .strict()
      .optional(),
    ...commonShape,
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional(),
            members: z.array(z.string()).optional(),
            condition: z
              .object({
                expression: z.string().optional(),
                title: z.string().optional(),
                description: z.string().optional(),
                location: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional(),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceName,
    body: z.object({ policy: policySchema.optional() }).strict().optional(),
    ...commonShape,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceName,
    body: z.object({ permissions: z.array(z.string()).optional() }).strict().optional(),
    ...commonShape,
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
  const parsed = schema.safeParse(input === undefined ? {} : input);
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_endpoint",
      description: "Deletes an endpoint from a service via DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.delete",
      inputSchema: deleteEndpointSchema,
      handler: (input) =>
        run(deleteEndpointSchema, input, async (parsed) => client.deleteEndpoint(parsed)),
    },
    {
      name: "get_endpoint",
      description: "Gets a single endpoint by resource name via GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.get",
      inputSchema: getEndpointSchema,
      handler: (input) => run(getEndpointSchema, input, async (parsed) => client.getEndpoint(parsed)),
    },
    {
      name: "update_endpoint",
      description: "Updates an endpoint's fields via PATCH /v1beta1/{name} with an update mask.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.patch",
      inputSchema: updateEndpointSchema,
      handler: (input) =>
        run(updateEndpointSchema, input, async (parsed) => client.updateEndpoint(parsed)),
    },
    {
      name: "list_locations",
      description: "Lists the supported Google Cloud locations for this service via GET /v1beta1/{name}/locations.",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "servicedirectory.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) => run(listLocationsSchema, input, async (parsed) => client.listLocations(parsed)),
    },
    {
      name: "resolve_service",
      description:
        "Returns a service and its associated endpoints via POST /v1beta1/{name}:resolve.",
      method: "POST",
      path: "/v1beta1/{name}:resolve",
      operationId: "servicedirectory.projects.locations.namespaces.services.resolve",
      inputSchema: resolveServiceSchema,
      handler: (input) =>
        run(resolveServiceSchema, input, async (parsed) => client.resolveService(parsed)),
    },
    {
      name: "list_endpoints",
      description: "Lists all endpoints of a service via GET /v1beta1/{parent}/endpoints.",
      method: "GET",
      path: "/v1beta1/{parent}/endpoints",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.list",
      inputSchema: listEndpointsSchema,
      handler: (input) => run(listEndpointsSchema, input, async (parsed) => client.listEndpoints(parsed)),
    },
    {
      name: "create_endpoint",
      description: "Creates an endpoint and returns it via POST /v1beta1/{parent}/endpoints.",
      method: "POST",
      path: "/v1beta1/{parent}/endpoints",
      operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.create",
      inputSchema: createEndpointSchema,
      handler: (input) => run(createEndpointSchema, input, async (parsed) => client.createEndpoint(parsed)),
    },
    {
      name: "list_namespaces",
      description: "Lists all namespaces of a project location via GET /v1beta1/{parent}/namespaces.",
      method: "GET",
      path: "/v1beta1/{parent}/namespaces",
      operationId: "servicedirectory.projects.locations.namespaces.list",
      inputSchema: listNamespacesSchema,
      handler: (input) => run(listNamespacesSchema, input, async (parsed) => client.listNamespaces(parsed)),
    },
    {
      name: "create_namespace",
      description: "Creates a namespace and returns it via POST /v1beta1/{parent}/namespaces.",
      method: "POST",
      path: "/v1beta1/{parent}/namespaces",
      operationId: "servicedirectory.projects.locations.namespaces.create",
      inputSchema: createNamespaceSchema,
      handler: (input) => run(createNamespaceSchema, input, async (parsed) => client.createNamespace(parsed)),
    },
    {
      name: "list_services",
      description: "Lists all services belonging to a namespace via GET /v1beta1/{parent}/services.",
      method: "GET",
      path: "/v1beta1/{parent}/services",
      operationId: "servicedirectory.projects.locations.namespaces.services.list",
      inputSchema: listServicesSchema,
      handler: (input) => run(listServicesSchema, input, async (parsed) => client.listServices(parsed)),
    },
    {
      name: "create_service",
      description: "Creates a service and returns it via POST /v1beta1/{parent}/services.",
      method: "POST",
      path: "/v1beta1/{parent}/services",
      operationId: "servicedirectory.projects.locations.namespaces.services.create",
      inputSchema: createServiceSchema,
      handler: (input) => run(createServiceSchema, input, async (parsed) => client.createService(parsed)),
    },
    {
      name: "get_iam_policy",
      description: "Gets the IAM policy for a resource via POST /v1beta1/{resource}:getIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "servicedirectory.projects.locations.namespaces.workloads.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) => run(getIamPolicySchema, input, async (parsed) => client.getIamPolicy(parsed)),
    },
    {
      name: "set_iam_policy",
      description: "Sets the IAM policy for a resource via POST /v1beta1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "servicedirectory.projects.locations.namespaces.workloads.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) => run(setIamPolicySchema, input, async (parsed) => client.setIamPolicy(parsed)),
    },
    {
      name: "test_iam_permissions",
      description:
        "Tests IAM permissions for a resource via POST /v1beta1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "servicedirectory.projects.locations.namespaces.workloads.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) => client.testIamPermissions(parsed)),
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

export type { ClientOptions, Endpoint, Namespace, Service };
