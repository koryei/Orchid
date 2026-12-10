import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the OS Config API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-osconfig-v1beta-openapi";
const SERVER_VERSION = "v1beta";

/** Shared query parameters of the Google API surface. */
const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for the fields of a partial response."),
  key: z.string().min(1).optional().describe("API key of the calling project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string identifying the end user for quota purposes."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media uploads."),
};

/** Pagination and filtering query parameters of list operations. */
const pageQuery = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return."),
  pageToken: z.string().min(1).optional().describe("Token from a previous page of results."),
  filter: z.string().min(1).optional().describe("Filter expression applied to the results."),
};

/** Free-form JSON object body (a Google API message). */
const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON object body matching the Google API message of the operation.");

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

/** Declarative description of one tool backed by an OpenAPI operation. */
interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParam: string;
  readonly shape: z.ZodRawShape;
  readonly queryKeys: readonly string[];
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "lookup_effective_guest_policy",
    description:
      "Look up the effective guest policy that applies to a VM instance, merging every policy assigned to the instance ancestry.",
    method: "POST",
    path: "/v1beta/{instance}:lookupEffectiveGuestPolicy",
    operationId: "osconfig.projects.zones.instances.lookupEffectiveGuestPolicy",
    pathParam: "instance",
    shape: {
      instance: z.string().min(1).describe("Required. The VM instance whose policies are looked up."),
      body: z
        .object({
          osArchitecture: z.string().optional(),
          osShortName: z.string().optional(),
          osVersion: z.string().optional(),
        })
        .strict()
        .optional()
        .describe("Request message describing the operating system of the instance."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
  {
    name: "delete_patch_deployment",
    description: "Delete an OS Config patch deployment.",
    method: "DELETE",
    path: "/v1beta/{name}",
    operationId: "osconfig.projects.patchDeployments.delete",
    pathParam: "name",
    shape: {
      name: z
        .string()
        .min(1)
        .describe("Required. Resource name of the patch deployment: `projects/*/patchDeployments/*`."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
  {
    name: "get_patch_job",
    description: "Get a patch job to track the progress of an ongoing job or review a completed one.",
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "osconfig.projects.patchJobs.get",
    pathParam: "name",
    shape: {
      name: z.string().min(1).describe("Required. Name of the patch job: `projects/*/patchJobs/*`."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
  {
    name: "patch_patch_deployment",
    description: "Update an OS Config patch deployment.",
    method: "PATCH",
    path: "/v1beta/{name}",
    operationId: "osconfig.projects.patchDeployments.patch",
    pathParam: "name",
    shape: {
      name: z
        .string()
        .min(1)
        .describe("Unique name of the patch deployment: `projects/{project_id}/patchDeployments/{id}`."),
      updateMask: z
        .string()
        .min(1)
        .optional()
        .describe("Optional. Field mask controlling which fields are updated."),
      body: jsonBody.optional().describe("PatchDeployment resource with the new field values."),
      ...commonQuery,
    },
    queryKeys: ["updateMask", ...Object.keys(commonQuery)],
  },
  {
    name: "cancel_patch_job",
    description: "Cancel an active patch job. Canceled patch jobs cannot be restarted.",
    method: "POST",
    path: "/v1beta/{name}:cancel",
    operationId: "osconfig.projects.patchJobs.cancel",
    pathParam: "name",
    shape: {
      name: z.string().min(1).describe("Required. Name of the patch job: `projects/*/patchJobs/*`."),
      body: jsonBody.optional().describe("CancelPatchJobRequest message."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
  {
    name: "pause_patch_deployment",
    description: "Change the state of a patch deployment to PAUSED so it stops generating patch jobs.",
    method: "POST",
    path: "/v1beta/{name}:pause",
    operationId: "osconfig.projects.patchDeployments.pause",
    pathParam: "name",
    shape: {
      name: z
        .string()
        .min(1)
        .describe("Required. Resource name of the patch deployment: `projects/*/patchDeployments/*`."),
      body: jsonBody.optional().describe("PausePatchDeploymentRequest message."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
  {
    name: "resume_patch_deployment",
    description: "Change the state of a patch deployment back to ACTIVE so it resumes generating patch jobs.",
    method: "POST",
    path: "/v1beta/{name}:resume",
    operationId: "osconfig.projects.patchDeployments.resume",
    pathParam: "name",
    shape: {
      name: z
        .string()
        .min(1)
        .describe("Required. Resource name of the patch deployment: `projects/*/patchDeployments/*`."),
      body: jsonBody.optional().describe("ResumePatchDeploymentRequest message."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
  {
    name: "list_guest_policies",
    description: "Get a page of OS Config guest policies.",
    method: "GET",
    path: "/v1beta/{parent}/guestPolicies",
    operationId: "osconfig.projects.guestPolicies.list",
    pathParam: "parent",
    shape: {
      parent: z
        .string()
        .min(1)
        .describe("Required. Parent resource name: `projects/{project_number}`."),
      pageSize: pageQuery.pageSize,
      pageToken: pageQuery.pageToken,
      ...commonQuery,
    },
    queryKeys: ["pageSize", "pageToken", ...Object.keys(commonQuery)],
  },
  {
    name: "create_guest_policy",
    description: "Create an OS Config guest policy.",
    method: "POST",
    path: "/v1beta/{parent}/guestPolicies",
    operationId: "osconfig.projects.guestPolicies.create",
    pathParam: "parent",
    shape: {
      parent: z
        .string()
        .min(1)
        .describe("Required. Parent resource name: `projects/{project_number}`."),
      guestPolicyId: z
        .string()
        .min(1)
        .optional()
        .describe("Required by the API. Logical lowercase name of the guest policy."),
      body: jsonBody.describe("GuestPolicy resource to create."),
      ...commonQuery,
    },
    queryKeys: ["guestPolicyId", ...Object.keys(commonQuery)],
  },
  {
    name: "list_patch_job_instance_details",
    description: "Get a list of instance details for a given patch job.",
    method: "GET",
    path: "/v1beta/{parent}/instanceDetails",
    operationId: "osconfig.projects.patchJobs.instanceDetails.list",
    pathParam: "parent",
    shape: {
      parent: z
        .string()
        .min(1)
        .describe("Required. Parent of the instances: `projects/*/patchJobs/*`."),
      filter: pageQuery.filter,
      pageSize: pageQuery.pageSize,
      pageToken: pageQuery.pageToken,
      ...commonQuery,
    },
    queryKeys: ["filter", "pageSize", "pageToken", ...Object.keys(commonQuery)],
  },
  {
    name: "list_patch_deployments",
    description: "Get a page of OS Config patch deployments.",
    method: "GET",
    path: "/v1beta/{parent}/patchDeployments",
    operationId: "osconfig.projects.patchDeployments.list",
    pathParam: "parent",
    shape: {
      parent: z.string().min(1).describe("Required. Parent resource name: `projects/*`."),
      pageSize: pageQuery.pageSize,
      pageToken: pageQuery.pageToken,
      ...commonQuery,
    },
    queryKeys: ["pageSize", "pageToken", ...Object.keys(commonQuery)],
  },
  {
    name: "create_patch_deployment",
    description: "Create an OS Config patch deployment.",
    method: "POST",
    path: "/v1beta/{parent}/patchDeployments",
    operationId: "osconfig.projects.patchDeployments.create",
    pathParam: "parent",
    shape: {
      parent: z.string().min(1).describe("Required. Project to apply the deployment to: `projects/*`."),
      patchDeploymentId: z
        .string()
        .min(1)
        .optional()
        .describe("Required by the API. Logical lowercase name of the patch deployment."),
      body: jsonBody.describe("PatchDeployment resource to create."),
      ...commonQuery,
    },
    queryKeys: ["patchDeploymentId", ...Object.keys(commonQuery)],
  },
  {
    name: "list_patch_jobs",
    description: "Get a list of patch jobs.",
    method: "GET",
    path: "/v1beta/{parent}/patchJobs",
    operationId: "osconfig.projects.patchJobs.list",
    pathParam: "parent",
    shape: {
      parent: z.string().min(1).describe("Required. Parent resource name: `projects/*`."),
      filter: pageQuery.filter,
      pageSize: pageQuery.pageSize,
      pageToken: pageQuery.pageToken,
      ...commonQuery,
    },
    queryKeys: ["filter", "pageSize", "pageToken", ...Object.keys(commonQuery)],
  },
  {
    name: "execute_patch_job",
    description: "Patch VM instances by creating and running a patch job.",
    method: "POST",
    path: "/v1beta/{parent}/patchJobs:execute",
    operationId: "osconfig.projects.patchJobs.execute",
    pathParam: "parent",
    shape: {
      parent: z.string().min(1).describe("Required. Project to run the patch in: `projects/*`."),
      body: jsonBody.describe("ExecutePatchJobRequest message."),
      ...commonQuery,
    },
    queryKeys: Object.keys(commonQuery),
  },
];

function buildTool(client: OrchidClient, spec: ToolSpec): McpTool {
  const schema = z.object(spec.shape).strict();
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed: Record<string, unknown>) => {
        const pathParams: Record<string, string> = {
          [spec.pathParam]: String(parsed[spec.pathParam]),
        };
        const query: Record<string, QueryValue> = {};
        for (const key of spec.queryKeys) {
          const value = parsed[key];
          if (value !== undefined) {
            query[key] = value as QueryValue;
          }
        }
        return client.call(spec.method, spec.path, {
          pathParams,
          query,
          body: parsed["body"],
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => buildTool(client, spec));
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
