import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-osconfig-v1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonBodySchema = z
  .record(z.unknown())
  .optional()
  .describe("Request body as a JSON object matching the OpenAPI request schema");

const globalShape = {
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Selector of fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().min(1).optional().describe("Opaque string used for quota purposes"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const pageShape = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of results to return"),
  pageToken: z
    .string()
    .min(1)
    .optional()
    .describe("Pagination token returned from a previous call"),
};

const nameSchema = z.string().min(1).describe("Required. Resource name of the OS Config resource");

const parentSchema = z
  .string()
  .min(1)
  .describe(
    "Required. Parent resource name, e.g. `projects/my-project` or `projects/my-project/locations/zone`"
  );

const viewSchema = z
  .enum(["INVENTORY_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("Inventory view indicating what information should be included");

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<JsonObject>;
}

function defineTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const getSchema = z.object({ name: nameSchema, view: viewSchema, ...globalShape }).strict();
  const patchSchema = z
    .object({
      name: nameSchema,
      updateMask: z
        .string()
        .min(1)
        .optional()
        .describe("Optional. Field mask controlling which fields are updated"),
      body: jsonBodySchema,
      ...globalShape,
    })
    .strict();
  const deleteSchema = z.object({ name: nameSchema, ...globalShape }).strict();
  const actionSchema = z.object({ name: nameSchema, body: jsonBodySchema, ...globalShape }).strict();
  const listRevisionsSchema = z.object({ name: nameSchema, ...pageShape, ...globalShape }).strict();
  const instanceDetailsSchema = z
    .object({
      parent: parentSchema,
      filter: z
        .string()
        .min(1)
        .optional()
        .describe("Filter by instance zone, name, state or failure reason"),
      ...pageShape,
      ...globalShape,
    })
    .strict();
  const inventoriesSchema = z
    .object({
      parent: parentSchema,
      filter: z.string().min(1).optional().describe("Criteria an Inventory resource must satisfy"),
      view: viewSchema,
      ...pageShape,
      ...globalShape,
    })
    .strict();
  const assignmentsListSchema = z.object({ parent: parentSchema, ...pageShape, ...globalShape }).strict();
  const assignmentsCreateSchema = z
    .object({
      parent: parentSchema,
      osPolicyAssignmentId: z
        .string()
        .min(1)
        .optional()
        .describe("Required in practice. Logical name of the OS policy assignment"),
      body: jsonBodySchema,
      ...globalShape,
    })
    .strict();
  const deploymentsListSchema = z.object({ parent: parentSchema, ...pageShape, ...globalShape }).strict();
  const deploymentsCreateSchema = z
    .object({
      parent: parentSchema,
      patchDeploymentId: z
        .string()
        .min(1)
        .optional()
        .describe("Required in practice. Name for the patch deployment in the project"),
      body: jsonBodySchema,
      ...globalShape,
    })
    .strict();
  const jobsListSchema = z
    .object({
      parent: parentSchema,
      filter: z.string().min(1).optional().describe("Filter on the patch_deployment field"),
      ...pageShape,
      ...globalShape,
    })
    .strict();
  const executeSchema = z.object({ parent: parentSchema, body: jsonBodySchema, ...globalShape }).strict();
  const reportsSchema = z
    .object({
      parent: parentSchema,
      filter: z
        .string()
        .min(1)
        .optional()
        .describe("Criteria an OSPolicyAssignmentReport resource must satisfy"),
      ...pageShape,
      ...globalShape,
    })
    .strict();
  const vulnerabilitiesSchema = z
    .object({
      parent: parentSchema,
      filter: z.string().min(1).optional().describe("Filter by vulnerability severity, e.g. HIGH"),
      ...pageShape,
      ...globalShape,
    })
    .strict();

  return [
    defineTool({
      name: "patch_jobs_get",
      description:
        "Get a patch job to track an ongoing job or review a completed one at GET /v1/{name}, with an optional inventory view.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "osconfig.projects.patchJobs.get",
      inputSchema: getSchema,
      execute: (parsed) => client.patchJobsGet(parsed),
    }),
    defineTool({
      name: "patch_deployments_patch",
      description:
        "Update an OS Config patch deployment at PATCH /v1/{name}, optionally limiting the update with a field mask.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "osconfig.projects.patchDeployments.patch",
      inputSchema: patchSchema,
      execute: (parsed) => client.patchDeploymentsPatch(parsed),
    }),
    defineTool({
      name: "patch_deployments_delete",
      description:
        "Delete an OS Config patch deployment at DELETE /v1/{name}. Requires the resource name `projects/*/patchDeployments/*`.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "osconfig.projects.patchDeployments.delete",
      inputSchema: deleteSchema,
      execute: (parsed) => client.patchDeploymentsDelete(parsed),
    }),
    defineTool({
      name: "patch_jobs_cancel",
      description:
        "Cancel an active patch job at POST /v1/{name}:cancel. Canceled patch jobs cannot be restarted.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "osconfig.projects.patchJobs.cancel",
      inputSchema: actionSchema,
      execute: (parsed) => client.patchJobsCancel(parsed),
    }),
    defineTool({
      name: "os_policy_assignments_list_revisions",
      description:
        "List the OS policy assignment revisions for one assignment at GET /v1/{name}:listRevisions.",
      method: "GET",
      path: "/v1/{name}:listRevisions",
      operationId: "osconfig.projects.locations.osPolicyAssignments.listRevisions",
      inputSchema: listRevisionsSchema,
      execute: (parsed) => client.osPolicyAssignmentsListRevisions(parsed),
    }),
    defineTool({
      name: "patch_deployments_pause",
      description:
        "Pause a patch deployment at POST /v1/{name}:pause so it stops generating patch jobs.",
      method: "POST",
      path: "/v1/{name}:pause",
      operationId: "osconfig.projects.patchDeployments.pause",
      inputSchema: actionSchema,
      execute: (parsed) => client.patchDeploymentsPause(parsed),
    }),
    defineTool({
      name: "patch_deployments_resume",
      description:
        "Resume a paused patch deployment at POST /v1/{name}:resume so it continues generating patch jobs.",
      method: "POST",
      path: "/v1/{name}:resume",
      operationId: "osconfig.projects.patchDeployments.resume",
      inputSchema: actionSchema,
      execute: (parsed) => client.patchDeploymentsResume(parsed),
    }),
    defineTool({
      name: "patch_jobs_instance_details_list",
      description:
        "List per-instance details of a patch job at GET /v1/{parent}/instanceDetails with filtering and pagination.",
      method: "GET",
      path: "/v1/{parent}/instanceDetails",
      operationId: "osconfig.projects.patchJobs.instanceDetails.list",
      inputSchema: instanceDetailsSchema,
      execute: (parsed) => client.patchJobsInstanceDetailsList(parsed),
    }),
    defineTool({
      name: "inventories_list",
      description:
        "List inventory data for all VM instances in a zone at GET /v1/{parent}/inventories.",
      method: "GET",
      path: "/v1/{parent}/inventories",
      operationId: "osconfig.projects.locations.instances.inventories.list",
      inputSchema: inventoriesSchema,
      execute: (parsed) => client.inventoriesList(parsed),
    }),
    defineTool({
      name: "os_policy_assignments_list",
      description:
        "List the OS policy assignments under a parent resource at GET /v1/{parent}/osPolicyAssignments.",
      method: "GET",
      path: "/v1/{parent}/osPolicyAssignments",
      operationId: "osconfig.projects.locations.osPolicyAssignments.list",
      inputSchema: assignmentsListSchema,
      execute: (parsed) => client.osPolicyAssignmentsList(parsed),
    }),
    defineTool({
      name: "os_policy_assignments_create",
      description:
        "Create an OS policy assignment and its first revision at POST /v1/{parent}/osPolicyAssignments. Returns a long running operation.",
      method: "POST",
      path: "/v1/{parent}/osPolicyAssignments",
      operationId: "osconfig.projects.locations.osPolicyAssignments.create",
      inputSchema: assignmentsCreateSchema,
      execute: (parsed) => client.osPolicyAssignmentsCreate(parsed),
    }),
    defineTool({
      name: "patch_deployments_list",
      description: "Get a page of OS Config patch deployments at GET /v1/{parent}/patchDeployments.",
      method: "GET",
      path: "/v1/{parent}/patchDeployments",
      operationId: "osconfig.projects.patchDeployments.list",
      inputSchema: deploymentsListSchema,
      execute: (parsed) => client.patchDeploymentsList(parsed),
    }),
    defineTool({
      name: "patch_deployments_create",
      description: "Create an OS Config patch deployment at POST /v1/{parent}/patchDeployments.",
      method: "POST",
      path: "/v1/{parent}/patchDeployments",
      operationId: "osconfig.projects.patchDeployments.create",
      inputSchema: deploymentsCreateSchema,
      execute: (parsed) => client.patchDeploymentsCreate(parsed),
    }),
    defineTool({
      name: "patch_jobs_list",
      description:
        "Get a list of patch jobs at GET /v1/{parent}/patchJobs with filtering and pagination.",
      method: "GET",
      path: "/v1/{parent}/patchJobs",
      operationId: "osconfig.projects.patchJobs.list",
      inputSchema: jobsListSchema,
      execute: (parsed) => client.patchJobsList(parsed),
    }),
    defineTool({
      name: "patch_jobs_execute",
      description:
        "Patch VM instances by creating and running a patch job at POST /v1/{parent}/patchJobs:execute.",
      method: "POST",
      path: "/v1/{parent}/patchJobs:execute",
      operationId: "osconfig.projects.patchJobs.execute",
      inputSchema: executeSchema,
      execute: (parsed) => client.patchJobsExecute(parsed),
    }),
    defineTool({
      name: "os_policy_assignment_reports_list",
      description:
        "List OS policy assignment reports for Compute Engine VM instances at GET /v1/{parent}/reports.",
      method: "GET",
      path: "/v1/{parent}/reports",
      operationId: "osconfig.projects.locations.instances.osPolicyAssignments.reports.list",
      inputSchema: reportsSchema,
      execute: (parsed) => client.osPolicyAssignmentReportsList(parsed),
    }),
    defineTool({
      name: "vulnerability_reports_list",
      description:
        "List vulnerability reports for all VM instances in a zone at GET /v1/{parent}/vulnerabilityReports.",
      method: "GET",
      path: "/v1/{parent}/vulnerabilityReports",
      operationId: "osconfig.projects.locations.instances.vulnerabilityReports.list",
      inputSchema: vulnerabilitiesSchema,
      execute: (parsed) => client.vulnerabilityReportsList(parsed),
    }),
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
