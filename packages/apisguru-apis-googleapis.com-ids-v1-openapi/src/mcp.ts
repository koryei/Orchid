import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud IDS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-ids-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side apps"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const nameShape = {
  name: z.string().min(1).describe("Resource name, e.g. projects/p/locations/l/operations/o"),
};

const resourceShape = {
  resource: z.string().min(1).describe("Resource name the IAM policy applies to"),
};

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    role: z.string().optional(),
    members: z.array(z.string().min(1)).optional(),
    condition: exprSchema.optional(),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
    exemptedMembers: z.array(z.string().min(1)).optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    service: z.string().optional(),
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    bindings: z.array(bindingSchema).optional(),
    auditConfigs: z.array(auditConfigSchema).optional(),
    etag: z.string().optional(),
  })
  .strict();

const endpointSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    network: z.string().optional(),
    severity: z
      .enum(["SEVERITY_UNSPECIFIED", "INFORMATIONAL", "LOW", "MEDIUM", "HIGH", "CRITICAL"])
      .optional(),
    threatExceptions: z.array(z.string().min(1)).optional(),
    trafficLogs: z.boolean().optional(),
    labels: z.record(z.string()).optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    endpointForwardingRule: z.string().optional(),
    endpointIp: z.string().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "READY", "DELETING", "UPDATING"]).optional(),
  })
  .strict();

const deleteOperationSchema = z
  .object({
    ...nameShape,
    requestId: z.string().optional().describe("Idempotency token for the delete"),
    ...commonShape,
  })
  .strict();

const getOperationSchema = z.object({ ...nameShape, ...commonShape }).strict();

const patchEndpointSchema = z
  .object({
    ...nameShape,
    requestId: z.string().optional(),
    updateMask: z.string().optional().describe("Field mask of the endpoint fields to overwrite"),
    body: endpointSchema.optional().describe("Endpoint resource to apply"),
    ...commonShape,
  })
  .strict();

const listLocationsSchema = z
  .object({
    ...nameShape,
    filter: z.string().optional(),
    pageSize: z.number().int().optional(),
    pageToken: z.string().optional(),
    ...commonShape,
  })
  .strict();

const listOperationsSchema = z
  .object({
    ...nameShape,
    filter: z.string().optional(),
    pageSize: z.number().int().optional(),
    pageToken: z.string().optional(),
    ...commonShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    ...nameShape,
    body: z.object({}).strict().optional().describe("CancelOperationRequest payload"),
    ...commonShape,
  })
  .strict();

const listEndpointsSchema = z
  .object({
    parent: z.string().min(1).describe("Parent owning the endpoints, e.g. projects/p/locations/l"),
    filter: z.string().optional(),
    orderBy: z.string().optional(),
    pageSize: z.number().int().optional(),
    pageToken: z.string().optional(),
    ...commonShape,
  })
  .strict();

const createEndpointSchema = z
  .object({
    parent: z.string().min(1).describe("Parent owning the endpoints, e.g. projects/p/locations/l"),
    endpointId: z.string().optional().describe("Endpoint identifier within the parent"),
    requestId: z.string().optional().describe("Idempotency token for the create"),
    body: endpointSchema.optional().describe("Endpoint resource to create"),
    ...commonShape,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    ...resourceShape,
    "options.requestedPolicyVersion": z.number().int().optional(),
    ...commonShape,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    ...resourceShape,
    policy: policySchema.optional().describe("Complete policy to apply to the resource"),
    updateMask: z.string().optional().describe("Field mask limiting which policy fields change"),
    ...commonShape,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    ...resourceShape,
    permissions: z.array(z.string().min(1)).optional().describe("Permissions to check"),
    ...commonShape,
  })
  .strict();

/** Split parsed tool input into common query params and the remaining fields. */
function splitCommon<T extends Record<string, unknown>>(
  parsed: T
): { common: CommonParams; rest: Omit<T, keyof CommonParams> } {
  const common: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  const commonKeys = new Set<string>([
    "$.xgafv",
    "access_token",
    "alt",
    "callback",
    "fields",
    "key",
    "oauth_token",
    "prettyPrint",
    "quotaUser",
    "upload_protocol",
    "uploadType",
  ]);
  for (const [key, value] of Object.entries(parsed)) {
    if (commonKeys.has(key)) {
      common[key] = value;
    } else {
      rest[key] = value;
    }
  }
  return { common: common as CommonParams, rest: rest as Omit<T, keyof CommonParams> };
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
      name: "ids_delete_operation",
      description:
        "Delete a long-running operation. The client is no longer interested in the result; the operation is not cancelled. DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "ids.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.deleteOperation({ ...rest, ...common });
        }),
    },
    {
      name: "ids_get_operation",
      description: "Get the latest state of a long-running operation for polling. GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "ids.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.getOperation({ ...rest, ...common });
        }),
    },
    {
      name: "ids_patch_endpoint",
      description: "Update the parameters of a single IDS Endpoint using a field mask. PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "ids.projects.locations.endpoints.patch",
      inputSchema: patchEndpointSchema,
      handler: (input) =>
        run(patchEndpointSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.patchEndpoint({ ...rest, ...common });
        }),
    },
    {
      name: "ids_list_locations",
      description: "List the locations supported by the Cloud IDS service. GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "ids.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.listLocations({ ...rest, ...common });
        }),
    },
    {
      name: "ids_list_operations",
      description:
        "List operations matching a standard filter under a parent resource. GET /v1/{name}/operations.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "ids.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.listOperations({ ...rest, ...common });
        }),
    },
    {
      name: "ids_cancel_operation",
      description: "Start asynchronous cancellation of a long-running operation. POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "ids.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.cancelOperation({ ...rest, ...common });
        }),
    },
    {
      name: "ids_list_endpoints",
      description: "List the IDS Endpoints in a given project and location. GET /v1/{parent}/endpoints.",
      method: "GET",
      path: "/v1/{parent}/endpoints",
      operationId: "ids.projects.locations.endpoints.list",
      inputSchema: listEndpointsSchema,
      handler: (input) =>
        run(listEndpointsSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.listEndpoints({ ...rest, ...common });
        }),
    },
    {
      name: "ids_create_endpoint",
      description:
        "Create a new IDS Endpoint in a given project and location. POST /v1/{parent}/endpoints.",
      method: "POST",
      path: "/v1/{parent}/endpoints",
      operationId: "ids.projects.locations.endpoints.create",
      inputSchema: createEndpointSchema,
      handler: (input) =>
        run(createEndpointSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.createEndpoint({ ...rest, ...common });
        }),
    },
    {
      name: "ids_get_iam_policy",
      description:
        "Get the IAM access control policy for an endpoint resource. GET /v1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "ids.projects.locations.endpoints.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.getIamPolicy({ ...rest, ...common });
        }),
    },
    {
      name: "ids_set_iam_policy",
      description:
        "Set the IAM access control policy on an endpoint resource, replacing any existing policy. POST /v1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "ids.projects.locations.endpoints.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.setIamPolicy({
            resource: rest.resource,
            body: { policy: rest.policy, updateMask: rest.updateMask },
            ...common,
          });
        }),
    },
    {
      name: "ids_test_iam_permissions",
      description:
        "Return the permissions the caller holds on an endpoint resource. POST /v1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "ids.projects.locations.endpoints.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) => {
          const { common, rest } = splitCommon(parsed);
          return client.testIamPermissions({
            resource: rest.resource,
            body: { permissions: rest.permissions },
            ...common,
          });
        }),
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
