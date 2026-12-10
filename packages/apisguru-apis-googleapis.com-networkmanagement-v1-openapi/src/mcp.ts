import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConnectivityTest,
  type JsonObject,
  type Policy,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-networkmanagement-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key identifying your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().min(1).optional().describe("Quota bucket for server-side applications"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw or multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media or multipart)"),
};

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), z.unknown());

const connectivityTestSchema: z.ZodType<ConnectivityTest> = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().max(512).optional(),
    protocol: z.string().min(1).optional(),
    relatedProjects: z.array(z.string().min(1)).optional(),
    labels: z.record(z.string(), z.string()).optional(),
    source: jsonObjectSchema.optional(),
    destination: jsonObjectSchema.optional(),
  })
  .strict();

const policySchema: z.ZodType<Policy> = z
  .object({
    version: z.number().int().min(0).optional(),
    etag: z.string().min(1).optional(),
    bindings: z.array(jsonObjectSchema).optional(),
    auditConfigs: z.array(jsonObjectSchema).optional(),
  })
  .strict();

const deleteOperationSchema = z
  .object({ name: z.string().min(1).describe("The name of the operation resource to be deleted"), ...commonShape })
  .strict();

const getOperationSchema = z
  .object({ name: z.string().min(1).describe("The name of the operation resource"), ...commonShape })
  .strict();

const patchConnectivityTestSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Unique name: projects/{project_id}/locations/global/connectivityTests/{test_id}"),
    updateMask: z.string().min(1).optional().describe("Mask of fields to update"),
    body: connectivityTestSchema.describe("ConnectivityTest fields to patch"),
    ...commonShape,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection"),
    filter: z.string().min(1).optional().describe("Filter narrowing results, e.g. displayName=tokyo"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of results to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response"),
    ...commonShape,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource"),
    filter: z.string().min(1).optional().describe("The standard list filter"),
    pageSize: z.number().int().min(1).optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    ...commonShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be cancelled"),
    body: jsonObjectSchema.optional().describe("CancelOperationRequest payload"),
    ...commonShape,
  })
  .strict();

const rerunConnectivityTestSchema = z
  .object({
    name: z.string().min(1).describe("Connectivity Test resource name"),
    body: jsonObjectSchema.optional().describe("RerunConnectivityTestRequest payload"),
    ...commonShape,
  })
  .strict();

const listConnectivityTestsSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource: projects/{project_id}/locations/global"),
    filter: z.string().min(1).optional().describe("Filter expression for the listed resources"),
    orderBy: z.string().min(1).optional().describe("Field to sort the list by"),
    pageSize: z.number().int().min(1).optional().describe("Number of ConnectivityTests to return"),
    pageToken: z.string().min(1).optional().describe("Page token from an earlier query"),
    ...commonShape,
  })
  .strict();

const createConnectivityTestSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource: projects/{project_id}/locations/global"),
    testId: z
      .string()
      .min(1)
      .max(40)
      .regex(/^[a-z][a-z0-9-]*[a-z0-9]$/)
      .optional()
      .describe("Logical name of the test (lowercase letters, numbers and hyphens)"),
    body: connectivityTestSchema.describe("ConnectivityTest to create"),
    ...commonShape,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource for which the policy is being requested"),
    requestedPolicyVersion: z
      .number()
      .int()
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
    ...commonShape,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource for which the policy is being specified"),
    body: z
      .object({ policy: policySchema.optional(), updateMask: z.string().min(1).optional() })
      .strict() as z.ZodType<SetIamPolicyRequest>,
    ...commonShape,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: z.string().min(1).describe("The resource for which the permissions are being requested"),
    body: z
      .object({ permissions: z.array(z.string().min(1)).optional() })
      .strict() as z.ZodType<TestIamPermissionsRequest>,
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const text = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${text}` }], isError: true };
  }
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
      description: "Deletes a long-running operation from DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "networkmanagement.projects.locations.global.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) =>
          client.deleteOperation(parsed.name, parsed)
        ),
    },
    {
      name: "operations_get",
      description: "Gets the latest state of a long-running operation from GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "networkmanagement.projects.locations.global.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) => client.getOperation(parsed.name, parsed)),
    },
    {
      name: "connectivity_tests_patch",
      description: "Updates the configuration of an existing ConnectivityTest via PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.patch",
      inputSchema: patchConnectivityTestSchema,
      handler: (input) =>
        run(patchConnectivityTestSchema, input, async (parsed) =>
          client.patchConnectivityTest(parsed.name, parsed.body, { ...parsed, updateMask: parsed.updateMask })
        ),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations via GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "networkmanagement.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) => client.listLocations(parsed.name, parsed)),
    },
    {
      name: "operations_list",
      description: "Lists operations that match a filter via GET /v1/{name}/operations.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "networkmanagement.projects.locations.global.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) => client.listOperations(parsed.name, parsed)),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation of an operation via POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "networkmanagement.projects.locations.global.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "connectivity_tests_rerun",
      description: "Reruns an existing ConnectivityTest via POST /v1/{name}:rerun.",
      method: "POST",
      path: "/v1/{name}:rerun",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.rerun",
      inputSchema: rerunConnectivityTestSchema,
      handler: (input) =>
        run(rerunConnectivityTestSchema, input, async (parsed) =>
          client.rerunConnectivityTest(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "connectivity_tests_list",
      description: "Lists all Connectivity Tests owned by a project via GET /v1/{parent}/connectivityTests.",
      method: "GET",
      path: "/v1/{parent}/connectivityTests",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.list",
      inputSchema: listConnectivityTestsSchema,
      handler: (input) =>
        run(listConnectivityTestsSchema, input, async (parsed) =>
          client.listConnectivityTests(parsed.parent, parsed)
        ),
    },
    {
      name: "connectivity_tests_create",
      description: "Creates a new Connectivity Test via POST /v1/{parent}/connectivityTests.",
      method: "POST",
      path: "/v1/{parent}/connectivityTests",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.create",
      inputSchema: createConnectivityTestSchema,
      handler: (input) =>
        run(createConnectivityTestSchema, input, async (parsed) =>
          client.createConnectivityTest(parsed.parent, parsed.body, parsed)
        ),
    },
    {
      name: "connectivity_tests_get_iam_policy",
      description: "Gets the access control policy for a resource via GET /v1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy(parsed.resource, {
            ...parsed,
            requestedPolicyVersion: parsed.requestedPolicyVersion,
          })
        ),
    },
    {
      name: "connectivity_tests_set_iam_policy",
      description: "Sets the access control policy on a resource via POST /v1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) =>
          client.setIamPolicy(parsed.resource, parsed.body, parsed)
        ),
    },
    {
      name: "connectivity_tests_test_iam_permissions",
      description:
        "Returns permissions that a caller has on a resource via POST /v1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "networkmanagement.projects.locations.global.connectivityTests.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) =>
          client.testIamPermissions(parsed.resource, parsed.body, parsed)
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
