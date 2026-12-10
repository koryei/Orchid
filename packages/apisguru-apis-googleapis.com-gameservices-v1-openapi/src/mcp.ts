import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelOperationRequest,
  type ClientOptions,
  type Empty,
  type ListLocationsResponse,
  type ListOperationsResponse,
  type Operation,
  type Policy,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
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

/** Semantic MCP server exposing every operation of the Game Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gameservices-v1-openapi";
const SERVER_VERSION = "1.0.0";

const googleQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)."),
};

const nameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("The operation resource name, e.g. projects/my-project/locations/us-east1/operations/123"),
    ...googleQueryShape,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection, e.g. projects/my-project"),
    filter: z.string().min(1).optional().describe('A filter to narrow results, e.g. "displayName=tokyo".'),
    includeUnrevealedLocations: z.boolean().optional().describe("Include locations not yet revealed."),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of results to return."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response."),
    ...googleQueryShape,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The operation's parent resource, e.g. projects/my-project/locations/us-east1"),
    filter: z.string().min(1).optional().describe("The standard list filter."),
    pageSize: z.number().int().min(1).optional().describe("The standard list page size."),
    pageToken: z.string().min(1).optional().describe("The standard list page token."),
    ...googleQueryShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The operation resource name to cancel."),
    ...googleQueryShape,
  })
  .strict();

const exprSchema = z
  .object({
    expression: z.string().optional().describe("Expression in Common Expression Language syntax."),
    title: z.string().optional().describe("Short title for the expression."),
    description: z.string().optional().describe("Longer description of the expression."),
    location: z.string().optional().describe("Location for error reporting."),
  })
  .strict();

const bindingSchema = z
  .object({
    role: z.string().optional().describe("Role assigned to the members, e.g. roles/viewer."),
    members: z.array(z.string()).optional().describe("Principals granted the role."),
    condition: exprSchema.optional().describe("Condition that must evaluate to true for the binding to apply."),
    bindingId: z.string().optional().describe("Identifier of the binding."),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
    exemptedMembers: z.array(z.string()).optional().describe("Identities exempted from logging."),
    ignoreChildExemptions: z.boolean().optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    service: z.string().optional().describe("Service enabled for audit logging."),
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Policy format version: 0, 1 or 3."),
    etag: z.string().optional().describe("Optimistic concurrency token, base64 encoded."),
    bindings: z.array(bindingSchema).optional().describe("Role bindings of the policy."),
    auditConfigs: z.array(auditConfigSchema).optional().describe("Cloud audit logging configuration."),
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource whose policy is requested."),
    "options.requestedPolicyVersion": z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)."),
    ...googleQueryShape,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource whose policy is replaced."),
    policy: policySchema.optional().describe("The complete policy to apply to the resource."),
    updateMask: z.string().optional().describe("Field mask selecting the policy fields to modify."),
    ...googleQueryShape,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: z.string().min(1).describe("The resource whose permissions are checked."),
    permissions: z
      .array(z.string().min(1))
      .min(1)
      .optional()
      .describe("The set of permissions to check, wildcards are not allowed."),
    ...googleQueryShape,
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
      name: "operations_delete",
      description:
        "Deletes a long-running operation, indicating the client no longer cares about its result. It does not cancel the operation. DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "gameservices.projects.locations.operations.delete",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, async (parsed): Promise<Empty> => client.deleteOperation(parsed)),
    },
    {
      name: "operations_get",
      description: "Gets the latest state of a long-running operation so the result can be polled. GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "gameservices.projects.locations.operations.get",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, async (parsed): Promise<Operation> => client.getOperation(parsed)),
    },
    {
      name: "locations_list",
      description:
        "Lists information about the supported locations for the Game Services API. GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "gameservices.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> => client.listLocations(parsed)),
    },
    {
      name: "operations_list",
      description: "Lists operations that match the specified filter in the request. GET /v1/{name}/operations.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "gameservices.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (parsed): Promise<ListOperationsResponse> => client.listOperations(parsed)
        ),
    },
    {
      name: "operations_cancel",
      description:
        "Starts asynchronous cancellation on a long-running operation. The server makes a best effort cancel. POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "gameservices.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> => {
          const body: CancelOperationRequest = {};
          return client.cancelOperation(parsed, body);
        }),
    },
    {
      name: "game_server_deployments_get_iam_policy",
      description:
        "Gets the access control policy for a resource, returning an empty policy when none is set. GET /v1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "gameservices.projects.locations.gameServerDeployments.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) => run(getIamPolicySchema, input, async (parsed): Promise<Policy> => client.getIamPolicy(parsed)),
    },
    {
      name: "game_server_deployments_set_iam_policy",
      description:
        "Sets the access control policy on the specified resource, replacing any existing policy. POST /v1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "gameservices.projects.locations.gameServerDeployments.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> => {
          const body: SetIamPolicyRequest = {
            ...(parsed.policy === undefined ? {} : { policy: parsed.policy }),
            ...(parsed.updateMask === undefined ? {} : { updateMask: parsed.updateMask }),
          };
          return client.setIamPolicy(parsed, body);
        }),
    },
    {
      name: "game_server_deployments_test_iam_permissions",
      description:
        "Returns permissions that a caller has on the specified resource. POST /v1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "gameservices.projects.locations.gameServerDeployments.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> => {
          const body: TestIamPermissionsRequest =
            parsed.permissions === undefined ? {} : { permissions: parsed.permissions };
          return client.testIamPermissions(parsed, body);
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
