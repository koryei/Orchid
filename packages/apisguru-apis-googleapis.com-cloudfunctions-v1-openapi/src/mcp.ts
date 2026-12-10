import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallFunctionResponse,
  type CloudFunction,
  type GenerateDownloadUrlResponse,
  type GenerateUploadUrlResponse,
  type ListFunctionsResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Functions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudfunctions-v1-openapi";
const SERVER_VERSION = "1.0.0";

const resourceName = (label: string) =>
  z
    .string()
    .min(1)
    .max(2048)
    .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
      message: "Path traversal segment rejected",
    })
    .describe(label);

const locationParam = resourceName("Project and location in the format projects/*/locations/*");
const nameParam = resourceName(
  "Function resource name in the format projects/*/locations/*/functions/*"
);
const parentParam = resourceName("Parent in the format projects/*/locations/*");
const resourceParam = resourceName(
  "Resource whose IAM policy is addressed, e.g. projects/p/locations/l/functions/f"
);

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");
const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");
const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response");
const callbackSchema = z.string().min(1).optional().describe("JSON-P callback name");
const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");
const keySchema = z.string().min(1).optional().describe("API key");
const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");
const prettyPrintSchema = z.boolean().optional().describe("Return response with indentation and line breaks");
const quotaUserSchema = z.string().max(40).optional().describe("Opaque quota identifier");
const uploadProtocolSchema = z.string().min(1).optional().describe("Upload protocol for media");
const uploadTypeSchema = z.string().min(1).optional().describe("Legacy upload protocol for media");

const commonShape = {
  xgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

const pageSizeSchema = z.number().int().min(1).max(1000).optional().describe("Maximum results per page");
const pageTokenSchema = z.string().min(1).optional().describe("Page token from a previous response");

const functionBodySchema = z
  .object({
    name: z.string().min(1).optional().describe("Function resource name"),
    description: z.string().max(1024).optional().describe("User-provided description"),
    entryPoint: z.string().min(1).optional().describe("Name of the executed function in the source"),
    runtime: z.string().min(1).optional().describe("Runtime identifier, e.g. nodejs20"),
    availableMemoryMb: z.number().int().min(32).max(32768).optional().describe("Memory available in MB"),
    maxInstances: z.number().int().min(0).optional().describe("Maximum concurrent instances"),
    minInstances: z.number().int().min(0).optional().describe("Minimum warm instances"),
    timeout: z.string().min(1).optional().describe("Execution timeout as a duration string, e.g. 60s"),
    serviceAccountEmail: z.string().min(1).optional().describe("Service account email of the function"),
    sourceArchiveUrl: z.string().min(1).optional().describe("Cloud Storage URL of the source zip"),
    sourceUploadUrl: z.string().min(1).optional().describe("Signed upload URL of the source"),
    dockerRepository: z.string().min(1).optional().describe("Artifact Registry repository resource name"),
    kmsKeyName: z.string().min(1).optional().describe("KMS crypto key resource name"),
    vpcConnector: z.string().min(1).optional().describe("VPC connector resource name"),
    ingressSettings: z
      .enum([
        "INGRESS_SETTINGS_UNSPECIFIED",
        "ALLOW_ALL",
        "ALLOW_INTERNAL_ONLY",
        "ALLOW_INTERNAL_AND_GCLB",
      ])
      .optional()
      .describe("Ingress traffic policy"),
    environmentVariables: z
      .record(z.string(), z.string())
      .optional()
      .describe("Environment variables available at execution time"),
    buildEnvironmentVariables: z
      .record(z.string(), z.string())
      .optional()
      .describe("Environment variables available at build time"),
    labels: z.record(z.string(), z.string()).optional().describe("Labels attached to the function"),
  })
  .strict();

const callInputSchema = z
  .object({
    name: nameParam,
    data: z.string().optional().describe("Input passed to the function"),
    ...commonShape,
  })
  .strict();

const downloadUrlInputSchema = z
  .object({
    name: nameParam,
    versionId: z.string().min(1).optional().describe("Optional function version to download"),
    ...commonShape,
  })
  .strict();

const uploadUrlInputSchema = z
  .object({
    parent: parentParam,
    kmsKeyName: z
      .string()
      .min(1)
      .optional()
      .describe("KMS crypto key protecting intermediate source objects"),
    ...commonShape,
  })
  .strict();

const listOperationsInputSchema = z
  .object({
    filter: z.string().min(1).optional().describe("The standard list filter"),
    name: z.string().min(1).optional().describe("Parent resource name of the operations"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const createFunctionInputSchema = z
  .object({
    location: locationParam,
    functionBody: functionBodySchema.optional().describe("CloudFunction resource to create"),
    ...commonShape,
  })
  .strict();

const deleteFunctionInputSchema = z
  .object({
    name: nameParam,
    ...commonShape,
  })
  .strict();

const getFunctionInputSchema = z
  .object({
    name: nameParam,
    versionId: z.string().min(1).optional().describe("Optional historical configuration version"),
    ...commonShape,
  })
  .strict();

const patchFunctionInputSchema = z
  .object({
    name: nameParam,
    functionBody: functionBodySchema.optional().describe("CloudFunction patch payload"),
    updateMask: z.string().min(1).optional().describe("Fields of CloudFunction that have to be updated"),
    ...commonShape,
  })
  .strict();

const listLocationsInputSchema = z
  .object({
    name: resourceName("The resource that owns the locations collection"),
    filter: z.string().min(1).optional().describe("Filter such as displayName=tokyo"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const listFunctionsInputSchema = z
  .object({
    parent: parentParam,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const getIamPolicyInputSchema = z
  .object({
    resource: resourceParam,
    requestedPolicyVersion: z
      .number()
      .int()
      .min(0)
      .max(3)
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
    ...commonShape,
  })
  .strict();

const setIamPolicyInputSchema = z
  .object({
    resource: resourceParam,
    policy: z
      .object({
        version: z.number().int().min(0).optional().describe("Policy format version"),
        etag: z.string().optional().describe("Optimistic concurrency token"),
        bindings: z
          .array(
            z
              .object({
                role: z.string().min(1).describe("IAM role, e.g. roles/viewer"),
                members: z.array(z.string().min(1)).describe("Principals bound to the role"),
              })
              .strict()
          )
          .optional()
          .describe("Role bindings to apply"),
      })
      .strict()
      .optional()
      .describe("Complete policy to apply to the resource"),
    updateMask: z.string().min(1).optional().describe("Field mask of the policy fields to modify"),
    ...commonShape,
  })
  .strict();

const testIamPermissionsInputSchema = z
  .object({
    resource: resourceParam,
    permissions: z
      .array(z.string().min(1))
      .min(1)
      .describe("Permissions to check, e.g. cloudfunctions.functions.get"),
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
      name: "operations_list",
      description:
        "List long-running operations that match a filter, optionally scoped to a parent resource (GET /v1/operations).",
      method: "GET",
      path: "/v1/operations",
      operationId: "cloudfunctions.operations.list",
      inputSchema: listOperationsInputSchema,
      handler: (input) =>
        run(listOperationsInputSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed)
        ),
    },
    {
      name: "functions_create",
      description:
        "Create a function under the given project and location, returning a long-running operation (POST /v1/{location}/functions).",
      method: "POST",
      path: "/v1/{location}/functions",
      operationId: "cloudfunctions.projects.locations.functions.create",
      inputSchema: createFunctionInputSchema,
      handler: (input) =>
        run(createFunctionInputSchema, input, async (parsed): Promise<Operation> =>
          client.createFunction(parsed.location, parsed.functionBody ?? {}, parsed)
        ),
    },
    {
      name: "functions_delete",
      description:
        "Delete a function by resource name, returning a long-running operation (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "cloudfunctions.projects.locations.functions.delete",
      inputSchema: deleteFunctionInputSchema,
      handler: (input) =>
        run(deleteFunctionInputSchema, input, async (parsed): Promise<Operation> =>
          client.deleteFunction(parsed.name, parsed)
        ),
    },
    {
      name: "functions_get",
      description:
        "Return a function by resource name, optionally a historical configuration version (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "cloudfunctions.projects.locations.functions.get",
      inputSchema: getFunctionInputSchema,
      handler: (input) =>
        run(getFunctionInputSchema, input, async (parsed): Promise<CloudFunction> =>
          client.getFunction(parsed.name, parsed)
        ),
    },
    {
      name: "functions_patch",
      description:
        "Update an existing function using a field mask, returning a long-running operation (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "cloudfunctions.projects.locations.functions.patch",
      inputSchema: patchFunctionInputSchema,
      handler: (input) =>
        run(patchFunctionInputSchema, input, async (parsed): Promise<Operation> =>
          client.patchFunction(parsed.name, parsed.functionBody ?? {}, parsed)
        ),
    },
    {
      name: "locations_list",
      description:
        "List the supported locations of the service for a given resource (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "cloudfunctions.projects.locations.list",
      inputSchema: listLocationsInputSchema,
      handler: (input) =>
        run(listLocationsInputSchema, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations(parsed.name, parsed)
        ),
    },
    {
      name: "functions_call",
      description:
        "Synchronously invoke a deployed function with a data payload (POST /v1/{name}:call).",
      method: "POST",
      path: "/v1/{name}:call",
      operationId: "cloudfunctions.projects.locations.functions.call",
      inputSchema: callInputSchema,
      handler: (input) =>
        run(callInputSchema, input, async (parsed): Promise<CallFunctionResponse> =>
          client.callFunction(parsed.name, { data: parsed.data }, parsed)
        ),
    },
    {
      name: "functions_generate_download_url",
      description:
        "Return a signed URL for downloading the deployed function source code (POST /v1/{name}:generateDownloadUrl).",
      method: "POST",
      path: "/v1/{name}:generateDownloadUrl",
      operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl",
      inputSchema: downloadUrlInputSchema,
      handler: (input) =>
        run(downloadUrlInputSchema, input, async (parsed): Promise<GenerateDownloadUrlResponse> =>
          client.generateDownloadUrl(parsed.name, { versionId: parsed.versionId }, parsed)
        ),
    },
    {
      name: "functions_list",
      description:
        "List the functions that belong to a project and location (GET /v1/{parent}/functions).",
      method: "GET",
      path: "/v1/{parent}/functions",
      operationId: "cloudfunctions.projects.locations.functions.list",
      inputSchema: listFunctionsInputSchema,
      handler: (input) =>
        run(listFunctionsInputSchema, input, async (parsed): Promise<ListFunctionsResponse> =>
          client.listFunctions(parsed.parent, parsed)
        ),
    },
    {
      name: "functions_generate_upload_url",
      description:
        "Return a signed URL for uploading function source code (POST /v1/{parent}/functions:generateUploadUrl).",
      method: "POST",
      path: "/v1/{parent}/functions:generateUploadUrl",
      operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl",
      inputSchema: uploadUrlInputSchema,
      handler: (input) =>
        run(uploadUrlInputSchema, input, async (parsed): Promise<GenerateUploadUrlResponse> =>
          client.generateUploadUrl(parsed.parent, { kmsKeyName: parsed.kmsKeyName }, parsed)
        ),
    },
    {
      name: "functions_get_iam_policy",
      description:
        "Read the IAM access control policy of a function (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "cloudfunctions.projects.locations.functions.getIamPolicy",
      inputSchema: getIamPolicyInputSchema,
      handler: (input) =>
        run(getIamPolicyInputSchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(parsed.resource, parsed)
        ),
    },
    {
      name: "functions_set_iam_policy",
      description:
        "Replace the IAM access control policy of a function (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "cloudfunctions.projects.locations.functions.setIamPolicy",
      inputSchema: setIamPolicyInputSchema,
      handler: (input) =>
        run(setIamPolicyInputSchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(
            parsed.resource,
            { policy: parsed.policy, updateMask: parsed.updateMask },
            parsed
          )
        ),
    },
    {
      name: "functions_test_iam_permissions",
      description:
        "Test the caller's permissions against the IAM policy of a function (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "cloudfunctions.projects.locations.functions.testIamPermissions",
      inputSchema: testIamPermissionsInputSchema,
      handler: (input) =>
        run(testIamPermissionsInputSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, { permissions: parsed.permissions }, parsed)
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
