import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type ConnectivityTest,
  type Empty,
  type ListConnectivityTestsResponse,
  type ListLocationsResponse,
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

/** Semantic MCP server exposing every operation of the Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-networkmanagement-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial-response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const endpointSchema = z
  .object({
    ipAddress: z.string().optional().describe("IP address of the endpoint"),
    port: z.number().int().min(0).max(65535).optional().describe("IP protocol port"),
    instance: z.string().optional().describe("Compute Engine instance URI"),
    network: z.string().optional().describe("Compute Engine network URI"),
    projectId: z.string().optional().describe("Project ID where the endpoint is located"),
    networkType: z
      .enum(["NETWORK_TYPE_UNSPECIFIED", "GCP_NETWORK", "NON_GCP_NETWORK"])
      .optional()
      .describe("Type of network the endpoint sits in"),
    forwardingRule: z.string().optional().describe("Forwarding rule URI"),
    cloudSqlInstance: z.string().optional().describe("Cloud SQL instance URI"),
    gkeMasterCluster: z.string().optional().describe("GKE master cluster URI"),
  })
  .strict();

const connectivityTestSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the test"),
    description: z.string().max(512).optional().describe("User supplied description"),
    protocol: z.string().optional().describe("IP protocol, TCP when omitted"),
    source: endpointSchema.optional().describe("Source endpoint specification"),
    destination: endpointSchema.optional().describe("Destination endpoint specification"),
    labels: z.record(z.string()).optional().describe("User supplied metadata labels"),
    relatedProjects: z.array(z.string()).optional().describe("Other projects relevant to the analysis"),
  })
  .strict();

const exprSchema = z
  .object({
    expression: z.string().optional().describe("CEL expression text"),
    title: z.string().optional().describe("Short title of the expression"),
    description: z.string().optional().describe("Longer description of the expression"),
    location: z.string().optional().describe("Location of the expression for error reporting"),
  })
  .strict();

const bindingSchema = z
  .object({
    role: z.string().optional().describe("IAM role granted to the members"),
    members: z.array(z.string()).optional().describe("Principals receiving the role"),
    condition: exprSchema.optional().describe("Condition guarding the binding"),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Policy format version (0, 1 or 3)"),
    etag: z.string().optional().describe("Optimistic concurrency token"),
    bindings: z.array(bindingSchema).optional().describe("Role bindings"),
  })
  .strict();

const setIamPolicyBodySchema = z
  .object({
    policy: policySchema.optional().describe("Policy to apply"),
    updateMask: z.string().optional().describe("Fields of the policy to modify"),
  })
  .strict();

const testIamPermissionsBodySchema = z
  .object({
    permissions: z.array(z.string()).optional().describe("Permissions to check"),
  })
  .strict();

const nameSchema = z
  .object({ name: z.string().min(1).describe("Resource name"), ...commonFields })
  .strict();

const patchSchema = z
  .object({
    name: z.string().min(1).describe("Test resource name"),
    updateMask: z.string().optional().describe("Mask of fields to update"),
    body: connectivityTestSchema.optional().describe("Updated connectivity test"),
    ...commonFields,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("Resource that owns the locations collection"),
    filter: z.string().optional().describe("Filter expression"),
    pageSize: z.number().int().min(1).optional().describe("Maximum results per page"),
    pageToken: z.string().optional().describe("Page token from a previous call"),
    ...commonFields,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("Parent resource of the operations"),
    filter: z.string().optional().describe("Standard list filter"),
    pageSize: z.number().int().min(1).optional().describe("Maximum results per page"),
    pageToken: z.string().optional().describe("Standard list page token"),
    ...commonFields,
  })
  .strict();

const cancelSchema = z
  .object({
    name: z.string().min(1).describe("Operation resource to cancel"),
    body: z.record(z.unknown()).optional().describe("Cancel operation request payload"),
    ...commonFields,
  })
  .strict();

const rerunSchema = z
  .object({
    name: z.string().min(1).describe("Connectivity test resource name"),
    body: z.record(z.unknown()).optional().describe("Rerun request payload"),
    ...commonFields,
  })
  .strict();

const listTestsSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource of the connectivity tests"),
    filter: z.string().optional().describe("Filter expression"),
    orderBy: z.string().optional().describe("Field used to sort the list"),
    pageSize: z.number().int().min(1).optional().describe("Page size"),
    pageToken: z.string().optional().describe("Page token from an earlier query"),
    ...commonFields,
  })
  .strict();

const createTestSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource of the new test"),
    testId: z.string().optional().describe("Logical name of the test"),
    body: connectivityTestSchema.optional().describe("Connectivity test to create"),
    ...commonFields,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("Resource whose policy is requested"),
    requestedPolicyVersion: z.number().int().min(0).optional().describe("Maximum policy version to format"),
    ...commonFields,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("Resource whose policy is set"),
    body: setIamPolicyBodySchema.optional().describe("Set IAM policy request"),
    ...commonFields,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: z.string().min(1).describe("Resource whose permissions are checked"),
    body: testIamPermissionsBodySchema.optional().describe("Test IAM permissions request"),
    ...commonFields,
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

function commonOf(parsed: CommonParams): CommonParams {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_delete",
      description: "Delete a long-running operation from DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "networkmanagement.projects.locations.global.operations.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> => client.deleteOperation({ ...parsed })),
    },
    {
      name: "operations_get",
      description: "Get the latest state of a long-running operation from GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "networkmanagement.projects.locations.global.operations.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Operation> => client.getOperation({ ...parsed })),
    },
    {
      name: "connectivity_tests_patch",
      description: "Update an existing connectivity test via PATCH /v1beta1/{name}.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Operation> =>
          client.patchConnectivityTest({
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: parsed.body as ConnectivityTest | undefined,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "locations_list",
      description: "List supported locations from GET /v1beta1/{name}/locations.",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "networkmanagement.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations({
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "operations_list",
      description: "List operations matching a filter from GET /v1beta1/{name}/operations.",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "networkmanagement.projects.locations.global.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations({
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "operations_cancel",
      description: "Start asynchronous cancellation of an operation via POST /v1beta1/{name}:cancel.",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "networkmanagement.projects.locations.global.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation({ name: parsed.name, body: parsed.body, ...commonOf(parsed) })
        ),
    },
    {
      name: "connectivity_tests_rerun",
      description: "Rerun an existing connectivity test via POST /v1beta1/{name}:rerun.",
      method: "POST",
      path: "/v1beta1/{name}:rerun",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.rerun",
      inputSchema: rerunSchema,
      handler: (input) =>
        run(rerunSchema, input, async (parsed): Promise<Operation> =>
          client.rerunConnectivityTest({ name: parsed.name, body: parsed.body, ...commonOf(parsed) })
        ),
    },
    {
      name: "connectivity_tests_list",
      description: "List connectivity tests from GET /v1beta1/{parent}/connectivityTests.",
      method: "GET",
      path: "/v1beta1/{parent}/connectivityTests",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.list",
      inputSchema: listTestsSchema,
      handler: (input) =>
        run(listTestsSchema, input, async (parsed): Promise<ListConnectivityTestsResponse> =>
          client.listConnectivityTests({
            parent: parsed.parent,
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "connectivity_tests_create",
      description: "Create a connectivity test via POST /v1beta1/{parent}/connectivityTests.",
      method: "POST",
      path: "/v1beta1/{parent}/connectivityTests",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.create",
      inputSchema: createTestSchema,
      handler: (input) =>
        run(createTestSchema, input, async (parsed): Promise<Operation> =>
          client.createConnectivityTest({
            parent: parsed.parent,
            testId: parsed.testId,
            body: parsed.body as ConnectivityTest | undefined,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "connectivity_tests_get_iam_policy",
      description: "Read the IAM policy of a resource from GET /v1beta1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy({
            resource: parsed.resource,
            requestedPolicyVersion: parsed.requestedPolicyVersion,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "connectivity_tests_set_iam_policy",
      description: "Replace the IAM policy of a resource via POST /v1beta1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy({ resource: parsed.resource, body: parsed.body, ...commonOf(parsed) })
        ),
    },
    {
      name: "connectivity_tests_test_iam_permissions",
      description: "Check caller permissions via POST /v1beta1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions({
            resource: parsed.resource,
            body: parsed.body,
            ...commonOf(parsed),
          })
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
