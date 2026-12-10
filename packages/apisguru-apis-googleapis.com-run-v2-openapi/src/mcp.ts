import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IamPolicy,
  type JsonObject,
  type ListExecutionsResponse,
  type ListJobsResponse,
  type ListOperationsResponse,
  type ListRevisionsResponse,
  type ListServicesResponse,
  type ListTasksResponse,
  type LongrunningOperation,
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

/** Semantic MCP server exposing every operation of the Cloud Run Admin API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-run-v2-openapi";
const SERVER_VERSION = "0.0.1";

const nameField = z
  .string()
  .min(1)
  .describe(
    "Resource name, e.g. projects/{project}/locations/{location}/services/{service} or .../revisions/{revision}"
  );
const parentField = z
  .string()
  .min(1)
  .describe("Parent resource, e.g. projects/{project}/locations/{location} or .../jobs/{job}");
const resourceField = z
  .string()
  .min(1)
  .describe("Target resource name, e.g. projects/{project}/locations/{location}/services/{service}");

const pageSizeField = z.number().int().optional().describe("Maximum number of records to return");
const pageTokenField = z.string().optional().describe("Token from a previous list call");
const showDeletedField = z.boolean().optional().describe("Also return deleted (but unexpired) resources");
const validateOnlyField = z.boolean().optional().describe("Validate the request without persisting it");
const bodyField = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body serialized as application/json");

const deleteRevisionSchema = z
  .object({
    name: nameField,
    etag: z.string().optional().describe("Fingerprint of the resource to guard against conflicts"),
    validateOnly: validateOnlyField,
  })
  .strict();

const getRevisionSchema = z.object({ name: nameField }).strict();

const patchServiceSchema = z
  .object({
    name: nameField,
    allowMissing: z.boolean().optional().describe("Create the Service when it does not exist"),
    validateOnly: validateOnlyField,
    body: bodyField.describe("GoogleCloudRunV2Service to apply"),
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: nameField,
    filter: z.string().optional().describe("Filter matching completed or in-progress operations"),
    pageSize: pageSizeField,
    pageToken: pageTokenField,
  })
  .strict();

const cancelExecutionSchema = z
  .object({
    name: nameField,
    body: bodyField.describe("GoogleCloudRunV2CancelExecutionRequest"),
  })
  .strict();

const runJobSchema = z
  .object({
    name: nameField,
    body: bodyField.describe("GoogleCloudRunV2RunJobRequest"),
  })
  .strict();

const waitOperationSchema = z
  .object({
    name: nameField,
    body: bodyField.describe("GoogleLongrunningWaitOperationRequest"),
  })
  .strict();

const listExecutionsSchema = z
  .object({
    parent: parentField,
    pageSize: pageSizeField,
    pageToken: pageTokenField,
    showDeleted: showDeletedField,
  })
  .strict();

const listJobsSchema = z
  .object({
    parent: parentField,
    pageSize: pageSizeField,
    pageToken: pageTokenField,
    showDeleted: showDeletedField,
  })
  .strict();

const createJobSchema = z
  .object({
    parent: parentField,
    jobId: z.string().optional().describe("Unique identifier for the Job"),
    validateOnly: validateOnlyField,
    body: bodyField.describe("GoogleCloudRunV2Job to create"),
  })
  .strict();

const listRevisionsSchema = z
  .object({
    parent: parentField,
    pageSize: pageSizeField,
    pageToken: pageTokenField,
    showDeleted: showDeletedField,
  })
  .strict();

const listServicesSchema = z
  .object({
    parent: parentField,
    pageSize: pageSizeField,
    pageToken: pageTokenField,
    showDeleted: showDeletedField,
  })
  .strict();

const createServiceSchema = z
  .object({
    parent: parentField,
    serviceId: z.string().optional().describe("Unique identifier for the Service"),
    validateOnly: validateOnlyField,
    body: bodyField.describe("GoogleCloudRunV2Service to create"),
  })
  .strict();

const listTasksSchema = z
  .object({
    parent: parentField,
    pageSize: pageSizeField,
    pageToken: pageTokenField,
    showDeleted: showDeletedField,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceField,
    requestedPolicyVersion: z
      .number()
      .int()
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceField,
    body: bodyField.describe("GoogleIamV1SetIamPolicyRequest"),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceField,
    body: bodyField.describe("GoogleIamV1TestIamPermissionsRequest"),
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

function asBody(value: JsonObject | undefined): JsonObject {
  return value ?? {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "run_projects_locations_services_revisions_delete",
      description: "Deletes a Revision (DELETE /v2/{name}).",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "run.projects.locations.services.revisions.delete",
      inputSchema: deleteRevisionSchema,
      handler: (input) =>
        run(deleteRevisionSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.deleteRevision(parsed.name, { etag: parsed.etag, validateOnly: parsed.validateOnly })
        ),
    },
    {
      name: "run_projects_locations_services_revisions_get",
      description: "Gets information about a Revision (GET /v2/{name}).",
      method: "GET",
      path: "/v2/{name}",
      operationId: "run.projects.locations.services.revisions.get",
      inputSchema: getRevisionSchema,
      handler: (input) =>
        run(getRevisionSchema, input, async (parsed): Promise<JsonObject> => client.getRevision(parsed.name)),
    },
    {
      name: "run_projects_locations_services_patch",
      description: "Updates a Service (PATCH /v2/{name}).",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "run.projects.locations.services.patch",
      inputSchema: patchServiceSchema,
      handler: (input) =>
        run(patchServiceSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.patchService(
            parsed.name,
            asBody(parsed.body),
            { allowMissing: parsed.allowMissing, validateOnly: parsed.validateOnly }
          )
        ),
    },
    {
      name: "run_projects_locations_operations_list",
      description: "Lists operations that match the specified filter in the request (GET /v2/{name}/operations).",
      method: "GET",
      path: "/v2/{name}/operations",
      operationId: "run.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "run_projects_locations_jobs_executions_cancel",
      description: "Cancels an Execution (POST /v2/{name}:cancel).",
      method: "POST",
      path: "/v2/{name}:cancel",
      operationId: "run.projects.locations.jobs.executions.cancel",
      inputSchema: cancelExecutionSchema,
      handler: (input) =>
        run(cancelExecutionSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.cancelExecution(parsed.name, asBody(parsed.body))
        ),
    },
    {
      name: "run_projects_locations_jobs_run",
      description: "Triggers creation of a new Execution of this Job (POST /v2/{name}:run).",
      method: "POST",
      path: "/v2/{name}:run",
      operationId: "run.projects.locations.jobs.run",
      inputSchema: runJobSchema,
      handler: (input) =>
        run(runJobSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.runJob(parsed.name, asBody(parsed.body))
        ),
    },
    {
      name: "run_projects_locations_operations_wait",
      description: "Waits until the specified long-running operation is done or reaches a timeout (POST /v2/{name}:wait).",
      method: "POST",
      path: "/v2/{name}:wait",
      operationId: "run.projects.locations.operations.wait",
      inputSchema: waitOperationSchema,
      handler: (input) =>
        run(waitOperationSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.waitOperation(parsed.name, asBody(parsed.body))
        ),
    },
    {
      name: "run_projects_locations_jobs_executions_list",
      description: "Lists Executions from a Job (GET /v2/{parent}/executions).",
      method: "GET",
      path: "/v2/{parent}/executions",
      operationId: "run.projects.locations.jobs.executions.list",
      inputSchema: listExecutionsSchema,
      handler: (input) =>
        run(listExecutionsSchema, input, async (parsed): Promise<ListExecutionsResponse> =>
          client.listExecutions(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            showDeleted: parsed.showDeleted,
          })
        ),
    },
    {
      name: "run_projects_locations_jobs_list",
      description: "Lists Jobs (GET /v2/{parent}/jobs).",
      method: "GET",
      path: "/v2/{parent}/jobs",
      operationId: "run.projects.locations.jobs.list",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<ListJobsResponse> =>
          client.listJobs(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            showDeleted: parsed.showDeleted,
          })
        ),
    },
    {
      name: "run_projects_locations_jobs_create",
      description: "Creates a Job (POST /v2/{parent}/jobs).",
      method: "POST",
      path: "/v2/{parent}/jobs",
      operationId: "run.projects.locations.jobs.create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.createJob(parsed.parent, asBody(parsed.body), {
            jobId: parsed.jobId,
            validateOnly: parsed.validateOnly,
          })
        ),
    },
    {
      name: "run_projects_locations_services_revisions_list",
      description: "Lists Revisions from a given Service, or from a given location (GET /v2/{parent}/revisions).",
      method: "GET",
      path: "/v2/{parent}/revisions",
      operationId: "run.projects.locations.services.revisions.list",
      inputSchema: listRevisionsSchema,
      handler: (input) =>
        run(listRevisionsSchema, input, async (parsed): Promise<ListRevisionsResponse> =>
          client.listRevisions(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            showDeleted: parsed.showDeleted,
          })
        ),
    },
    {
      name: "run_projects_locations_services_list",
      description: "Lists Services (GET /v2/{parent}/services).",
      method: "GET",
      path: "/v2/{parent}/services",
      operationId: "run.projects.locations.services.list",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(listServicesSchema, input, async (parsed): Promise<ListServicesResponse> =>
          client.listServices(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            showDeleted: parsed.showDeleted,
          })
        ),
    },
    {
      name: "run_projects_locations_services_create",
      description: "Creates a new Service in a given project and location (POST /v2/{parent}/services).",
      method: "POST",
      path: "/v2/{parent}/services",
      operationId: "run.projects.locations.services.create",
      inputSchema: createServiceSchema,
      handler: (input) =>
        run(createServiceSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.createService(parsed.parent, asBody(parsed.body), {
            serviceId: parsed.serviceId,
            validateOnly: parsed.validateOnly,
          })
        ),
    },
    {
      name: "run_projects_locations_jobs_executions_tasks_list",
      description: "Lists Tasks from an Execution of a Job (GET /v2/{parent}/tasks).",
      method: "GET",
      path: "/v2/{parent}/tasks",
      operationId: "run.projects.locations.jobs.executions.tasks.list",
      inputSchema: listTasksSchema,
      handler: (input) =>
        run(listTasksSchema, input, async (parsed): Promise<ListTasksResponse> =>
          client.listTasks(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            showDeleted: parsed.showDeleted,
          })
        ),
    },
    {
      name: "run_projects_locations_services_get_iam_policy",
      description: "Gets the IAM Access Control policy for a Cloud Run Service (GET /v2/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v2/{resource}:getIamPolicy",
      operationId: "run.projects.locations.services.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<IamPolicy> =>
          client.getIamPolicy(parsed.resource, { requestedPolicyVersion: parsed.requestedPolicyVersion })
        ),
    },
    {
      name: "run_projects_locations_services_set_iam_policy",
      description: "Sets the IAM Access Control policy for a Service (POST /v2/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v2/{resource}:setIamPolicy",
      operationId: "run.projects.locations.services.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<IamPolicy> =>
          client.setIamPolicy(parsed.resource, asBody(parsed.body))
        ),
    },
    {
      name: "run_projects_locations_services_test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource (POST /v2/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v2/{resource}:testIamPermissions",
      operationId: "run.projects.locations.services.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, asBody(parsed.body))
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
