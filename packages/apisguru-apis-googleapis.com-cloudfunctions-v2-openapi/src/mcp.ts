import { z } from "zod";
import { ApiError, CloudFunctionsClient, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Functions v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudfunctions-v2-openapi";
const SERVER_VERSION = "0.0.1";

/** Common Google API query parameters shared by every operation. */
const standardQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol (e.g. raw, multipart)."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media (e.g. media, multipart)."),
} as const;

const nameParam = z
  .string()
  .min(1)
  .describe("Required. Resource name, e.g. projects/*/locations/*/functions/*.");
const parentParam = z.string().min(1).describe("Required. Parent resource, e.g. projects/*/locations/*.");
const resourceParam = z.string().min(1).describe("REQUIRED: The resource whose IAM policy is targeted.");

const jsonObject = z.record(z.unknown());

const functionBody = z
  .object({
    name: z.string().optional().describe("A user-defined name of the function."),
    description: z.string().optional().describe("User-provided description of a function."),
    buildConfig: jsonObject.optional().describe("Describes the Build step of the function."),
    serviceConfig: jsonObject.optional().describe("Describes the Service being deployed."),
    eventTrigger: jsonObject.optional().describe("An Eventarc trigger managed by Cloud Functions."),
    labels: z.record(z.string()).optional().describe("Labels associated with this Cloud Function."),
    environment: z.enum(["ENVIRONMENT_UNSPECIFIED", "GEN_1", "GEN_2"]).optional().describe("1st or 2nd Gen function."),
    kmsKeyName: z.string().optional().describe("KMS crypto key resource name."),
  })
  .strict();

const policyBody = z
  .object({
    policy: z
      .object({
        version: z.number().int().optional().describe("Policy format version."),
        etag: z.string().optional().describe("Optimistic concurrency control token."),
        bindings: z.array(jsonObject).optional().describe("Role/principal bindings."),
        auditConfigs: z.array(jsonObject).optional().describe("Cloud audit logging configuration."),
      })
      .strict()
      .optional()
      .describe("REQUIRED: The complete policy to be applied to the resource."),
    updateMask: z.string().optional().describe("FieldMask specifying which fields of the policy to modify."),
  })
  .strict();

const permissionsBody = z
  .object({
    permissions: z.array(z.string().min(1)).optional().describe("The set of permissions to check for the resource."),
  })
  .strict();

const emptyBody = z.object({}).strict();

const uploadBody = z
  .object({
    environment: z
      .enum(["ENVIRONMENT_UNSPECIFIED", "GEN_1", "GEN_2"])
      .optional()
      .describe("Target function environment."),
    kmsKeyName: z.string().optional().describe("KMS crypto key resource name for the source objects."),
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: CloudFunctionsClient, input: z.infer<Schema>) => Promise<unknown>;
}

/** Bind one tool definition to a client, validating input before executing. */
function makeTool<Schema extends z.ZodTypeAny>(
  client: CloudFunctionsClient,
  definition: ToolDefinition<Schema>
): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = definition.inputSchema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(detail));
      }
      try {
        return textResult(await definition.execute(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Fields that are consumed as path parameters or request bodies, never as query params. */
const NON_QUERY_KEYS = new Set<string>(["name", "parent", "resource", "body"]);

/** Keep only the supplied query parameters, dropping path params and the body. */
function queryOf(input: Readonly<Record<string, unknown>>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (NON_QUERY_KEYS.has(key) || value === undefined) {
      continue;
    }
    out[key] = value as QueryValue;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudFunctionsClient): readonly McpTool[] {
  return [
    makeTool(client, {
      name: "delete_function",
      description: "Deletes a function with the given name from the specified project (DELETE /v2/{name}).",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "cloudfunctions.projects.locations.functions.delete",
      inputSchema: z.object({ name: nameParam, ...standardQuery }).strict(),
      execute: (c, input) => c.deleteFunction(input.name, queryOf(input)),
    }),
    makeTool(client, {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation (GET /v2/{name}).",
      method: "GET",
      path: "/v2/{name}",
      operationId: "cloudfunctions.projects.locations.operations.get",
      inputSchema: z.object({ name: nameParam, ...standardQuery }).strict(),
      execute: (c, input) => c.getOperation(input.name, queryOf(input)),
    }),
    makeTool(client, {
      name: "update_function",
      description: "Updates an existing function (PATCH /v2/{name}).",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "cloudfunctions.projects.locations.functions.patch",
      inputSchema: z
        .object({
          name: nameParam,
          updateMask: z.string().optional().describe("The list of fields to be updated."),
          ...standardQuery,
          body: functionBody.optional().describe("The Function resource to apply."),
        })
        .strict(),
      execute: (c, input) => c.updateFunction(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v2/{name}/locations).",
      method: "GET",
      path: "/v2/{name}/locations",
      operationId: "cloudfunctions.projects.locations.list",
      inputSchema: z
        .object({
          name: nameParam,
          filter: z.string().optional().describe("A filter to narrow down results."),
          pageSize: z.number().int().optional().describe("Maximum number of results to return."),
          pageToken: z.string().optional().describe("Continuation token from a previous response."),
          ...standardQuery,
        })
        .strict(),
      execute: (c, input) => c.listLocations(input.name, queryOf(input)),
    }),
    makeTool(client, {
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v2/{name}/operations).",
      method: "GET",
      path: "/v2/{name}/operations",
      operationId: "cloudfunctions.projects.locations.operations.list",
      inputSchema: z
        .object({
          name: nameParam,
          filter: z.string().optional().describe("The standard list filter."),
          pageSize: z.number().int().optional().describe("The standard list page size."),
          pageToken: z.string().optional().describe("The standard list page token."),
          ...standardQuery,
        })
        .strict(),
      execute: (c, input) => c.listOperations(input.name, queryOf(input)),
    }),
    makeTool(client, {
      name: "abort_function_upgrade",
      description: "Aborts the generation upgrade process for a function (POST /v2/{name}:abortFunctionUpgrade).",
      method: "POST",
      path: "/v2/{name}:abortFunctionUpgrade",
      operationId: "cloudfunctions.projects.locations.functions.abortFunctionUpgrade",
      inputSchema: z.object({ name: nameParam, ...standardQuery, body: emptyBody.optional() }).strict(),
      execute: (c, input) => c.abortFunctionUpgrade(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "commit_function_upgrade",
      description:
        "Finalizes the upgrade after which it can not be rolled back (POST /v2/{name}:commitFunctionUpgrade).",
      method: "POST",
      path: "/v2/{name}:commitFunctionUpgrade",
      operationId: "cloudfunctions.projects.locations.functions.commitFunctionUpgrade",
      inputSchema: z.object({ name: nameParam, ...standardQuery, body: emptyBody.optional() }).strict(),
      execute: (c, input) => c.commitFunctionUpgrade(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "generate_download_url",
      description:
        "Returns a signed URL for downloading deployed function source code (POST /v2/{name}:generateDownloadUrl).",
      method: "POST",
      path: "/v2/{name}:generateDownloadUrl",
      operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl",
      inputSchema: z.object({ name: nameParam, ...standardQuery, body: emptyBody.optional() }).strict(),
      execute: (c, input) => c.generateDownloadUrl(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "redirect_function_upgrade_traffic",
      description:
        "Moves traffic from the 1st Gen function to the 2nd Gen copy (POST /v2/{name}:redirectFunctionUpgradeTraffic).",
      method: "POST",
      path: "/v2/{name}:redirectFunctionUpgradeTraffic",
      operationId: "cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic",
      inputSchema: z.object({ name: nameParam, ...standardQuery, body: emptyBody.optional() }).strict(),
      execute: (c, input) => c.redirectFunctionUpgradeTraffic(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "rollback_function_upgrade_traffic",
      description:
        "Reverts traffic to the original 1st Gen function (POST /v2/{name}:rollbackFunctionUpgradeTraffic).",
      method: "POST",
      path: "/v2/{name}:rollbackFunctionUpgradeTraffic",
      operationId: "cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic",
      inputSchema: z.object({ name: nameParam, ...standardQuery, body: emptyBody.optional() }).strict(),
      execute: (c, input) => c.rollbackFunctionUpgradeTraffic(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "setup_function_upgrade_config",
      description:
        "Creates a 2nd Gen copy of the function configuration (POST /v2/{name}:setupFunctionUpgradeConfig).",
      method: "POST",
      path: "/v2/{name}:setupFunctionUpgradeConfig",
      operationId: "cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig",
      inputSchema: z.object({ name: nameParam, ...standardQuery, body: emptyBody.optional() }).strict(),
      execute: (c, input) => c.setupFunctionUpgradeConfig(input.name, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "list_functions",
      description: "Returns a list of functions that belong to the requested project (GET /v2/{parent}/functions).",
      method: "GET",
      path: "/v2/{parent}/functions",
      operationId: "cloudfunctions.projects.locations.functions.list",
      inputSchema: z
        .object({
          parent: parentParam,
          filter: z.string().optional().describe("AIP-160 filter expression."),
          orderBy: z.string().optional().describe("Comma separated list of fields to sort by."),
          pageSize: z.number().int().optional().describe("Maximum number of functions to return per call."),
          pageToken: z.string().optional().describe("Continuation token from a previous response."),
          ...standardQuery,
        })
        .strict(),
      execute: (c, input) => c.listFunctions(input.parent, queryOf(input)),
    }),
    makeTool(client, {
      name: "create_function",
      description: "Creates a new function (POST /v2/{parent}/functions).",
      method: "POST",
      path: "/v2/{parent}/functions",
      operationId: "cloudfunctions.projects.locations.functions.create",
      inputSchema: z
        .object({
          parent: parentParam,
          functionId: z.string().optional().describe("The ID to use for the function."),
          ...standardQuery,
          body: functionBody.optional().describe("The Function resource to create."),
        })
        .strict(),
      execute: (c, input) => c.createFunction(input.parent, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "generate_upload_url",
      description:
        "Returns a signed URL for uploading function source code (POST /v2/{parent}/functions:generateUploadUrl).",
      method: "POST",
      path: "/v2/{parent}/functions:generateUploadUrl",
      operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl",
      inputSchema: z.object({ parent: parentParam, ...standardQuery, body: uploadBody.optional() }).strict(),
      execute: (c, input) => c.generateUploadUrl(input.parent, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "list_runtimes",
      description: "Returns a list of runtimes supported for the requested project (GET /v2/{parent}/runtimes).",
      method: "GET",
      path: "/v2/{parent}/runtimes",
      operationId: "cloudfunctions.projects.locations.runtimes.list",
      inputSchema: z
        .object({
          parent: parentParam,
          filter: z.string().optional().describe("AIP-160 filter expression."),
          ...standardQuery,
        })
        .strict(),
      execute: (c, input) => c.listRuntimes(input.parent, queryOf(input)),
    }),
    makeTool(client, {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource (GET /v2/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v2/{resource}:getIamPolicy",
      operationId: "cloudfunctions.projects.locations.functions.getIamPolicy",
      inputSchema: z
        .object({
          resource: resourceParam,
          "options.requestedPolicyVersion": z
            .number()
            .int()
            .optional()
            .describe("Maximum policy version used to format the policy."),
          ...standardQuery,
        })
        .strict(),
      execute: (c, input) => c.getIamPolicy(input.resource, queryOf(input)),
    }),
    makeTool(client, {
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource (POST /v2/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v2/{resource}:setIamPolicy",
      operationId: "cloudfunctions.projects.locations.functions.setIamPolicy",
      inputSchema: z.object({ resource: resourceParam, ...standardQuery, body: policyBody.optional() }).strict(),
      execute: (c, input) => c.setIamPolicy(input.resource, input.body ?? {}, queryOf(input)),
    }),
    makeTool(client, {
      name: "test_iam_permissions",
      description:
        "Returns permissions that a caller has on the specified resource (POST /v2/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v2/{resource}:testIamPermissions",
      operationId: "cloudfunctions.projects.locations.functions.testIamPermissions",
      inputSchema: z.object({ resource: resourceParam, ...standardQuery, body: permissionsBody.optional() }).strict(),
      execute: (c, input) => c.testIamPermissions(input.resource, input.body ?? {}, queryOf(input)),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudFunctionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudFunctionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudFunctionsClient());

export type { ClientOptions };
