import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Empty,
  type ListLocationsResponse,
  type ListManagementServersResponse,
  type ListOperationsResponse,
  type Operation,
  type Policy,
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

/** Semantic MCP server exposing every operation of the Backup and DR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-backupdr-v1-openapi";
const SERVER_VERSION = "0.0.1";

const globalFields = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
};

const jsonObject = z.record(z.string(), z.unknown());

const operationNameSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource, e.g. projects/p/locations/l/operations/op."),
    requestId: z.string().uuid().optional().describe("Optional unique request ID (UUID) to dedupe retries."),
    ...globalFields,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection, e.g. projects/p."),
    filter: z.string().optional().describe('Filter such as "displayName=tokyo" (AIP-160).'),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of results to return."),
    pageToken: z.string().optional().describe("Page token from a previous response."),
    ...globalFields,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource."),
    filter: z.string().optional().describe("The standard list filter."),
    pageSize: z.number().int().min(0).optional().describe("The standard list page size."),
    pageToken: z.string().optional().describe("The standard list page token."),
    ...globalFields,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be cancelled."),
    body: jsonObject.optional().describe("CancelOperationRequest payload."),
    ...globalFields,
  })
  .strict();

const listManagementServersSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Project and location, e.g. projects/{project_id}/locations/{location}. Use '-' for all locations."),
    filter: z.string().optional().describe("Filtering results."),
    orderBy: z.string().optional().describe("Hint for how to order the results."),
    pageSize: z.number().int().min(0).optional().describe("Requested page size."),
    pageToken: z.string().optional().describe("Token identifying a page of results."),
    ...globalFields,
  })
  .strict();

const createManagementServerSchema = z
  .object({
    parent: z.string().min(1).describe("Project and location, e.g. projects/{project_id}/locations/{location}."),
    managementServerId: z.string().min(1).optional().describe("Unique management server name for the project and location."),
    requestId: z.string().uuid().optional().describe("Optional unique request ID (UUID) to dedupe retries."),
    body: z
      .object({
        description: z.string().max(2048).optional().describe("Description (2048 characters or less)."),
        type: z.enum(["INSTANCE_TYPE_UNSPECIFIED", "BACKUP_RESTORE"]).optional().describe("ManagementServer type."),
        etag: z.string().optional().describe("Server specified ETag for optimistic concurrency."),
        labels: z.record(z.string(), z.string()).optional().describe("User provided metadata labels."),
        networks: z
          .array(
            z
              .object({
                network: z.string().optional().describe("GCE VPC network resource name."),
                peeringMode: z
                  .enum(["PEERING_MODE_UNSPECIFIED", "PRIVATE_SERVICE_ACCESS"])
                  .optional()
                  .describe("Network connect mode."),
              })
              .strict()
          )
          .describe("VPC networks to connect the instance to.")
          .optional(),
      })
      .strict()
      .describe("ManagementServer resource to create."),
    ...globalFields,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource for which the policy is being requested."),
    "options.requestedPolicyVersion": z
      .number()
      .int()
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)."),
    ...globalFields,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource for which the policy is being specified."),
    body: z
      .object({
        policy: z
          .object({
            version: z.number().int().optional().describe("Policy format version (0, 1 or 3)."),
            etag: z.string().optional().describe("Optimistic concurrency control token."),
            bindings: z.array(jsonObject).optional().describe("Role to principal bindings."),
            auditConfigs: z.array(jsonObject).optional().describe("Cloud audit logging configuration."),
          })
          .strict()
          .describe("Complete policy to apply."),
        updateMask: z.string().optional().describe("FieldMask of the policy fields to modify."),
      })
      .strict()
      .describe("SetIamPolicyRequest payload."),
    ...globalFields,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: z.string().min(1).describe("The resource for which the policy detail is being requested."),
    body: z
      .object({
        permissions: z.array(z.string()).optional().describe("Permissions to check (wildcards not allowed)."),
      })
      .strict()
      .describe("TestIamPermissionsRequest payload."),
    ...globalFields,
  })
  .strict();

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
      name: "delete_operation",
      description: "Deletes a long-running operation. The client is no longer interested in the result.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "backupdr.projects.locations.operations.delete",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (parsed): Promise<Empty> =>
          client.deleteOperation(parsed)
        ),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation for polling.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "backupdr.projects.locations.operations.get",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (parsed): Promise<Operation> =>
          client.getOperation(parsed)
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for the Backup and DR service.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "backupdr.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations(parsed)
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "backupdr.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed)
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "backupdr.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation(parsed, parsed.body ?? {})
        ),
    },
    {
      name: "list_management_servers",
      description: "Lists ManagementServers in a given project and location.",
      method: "GET",
      path: "/v1/{parent}/managementServers",
      operationId: "backupdr.projects.locations.managementServers.list",
      inputSchema: listManagementServersSchema,
      handler: (input) =>
        run(listManagementServersSchema, input, async (parsed): Promise<ListManagementServersResponse> =>
          client.listManagementServers(parsed)
        ),
    },
    {
      name: "create_management_server",
      description: "Creates a new ManagementServer in a given project and location.",
      method: "POST",
      path: "/v1/{parent}/managementServers",
      operationId: "backupdr.projects.locations.managementServers.create",
      inputSchema: createManagementServerSchema,
      handler: (input) =>
        run(createManagementServerSchema, input, async (parsed): Promise<Operation> =>
          client.createManagementServer(parsed, parsed.body)
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a ManagementServer resource.",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "backupdr.projects.locations.managementServers.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(parsed)
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on a ManagementServer resource, replacing any existing policy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "backupdr.projects.locations.managementServers.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(parsed, parsed.body)
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on a ManagementServer resource.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "backupdr.projects.locations.managementServers.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed, parsed.body)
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
