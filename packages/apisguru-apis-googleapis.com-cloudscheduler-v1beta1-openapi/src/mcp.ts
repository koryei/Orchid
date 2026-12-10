import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Empty,
  type GoogleQuery,
  type Job,
  type ListJobsResponse,
  type ListLocationsResponse,
  type PauseJobRequest,
  type ResumeJobRequest,
  type RunJobRequest,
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

/** Semantic MCP server exposing every operation of the Cloud Scheduler API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudscheduler-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceNameSchema = z
  .string()
  .min(1)
  .regex(/^[^\\\r\n]+$/, "Resource name must not contain backslashes or newlines")
  .describe("Resource name, e.g. projects/PROJECT_ID/locations/LOCATION_ID/jobs/JOB_ID");

const commonQueryShape = {
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial-response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().min(1).optional().describe("Quota bucket for the call"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const jobSchema = z
  .object({
    appEngineHttpTarget: z
      .object({
        appEngineRouting: z
          .object({
            host: z.string().optional(),
            instance: z.string().optional(),
            service: z.string().optional(),
            version: z.string().optional(),
          })
          .strict()
          .optional(),
        body: z.string().optional(),
        headers: z.record(z.string()).optional(),
        httpMethod: z.string().optional(),
        relativeUri: z.string().optional(),
      })
      .strict()
      .optional(),
    attemptDeadline: z.string().optional(),
    description: z.string().max(500).optional(),
    httpTarget: z
      .object({
        body: z.string().optional(),
        headers: z.record(z.string()).optional(),
        httpMethod: z.string().optional(),
        oauthToken: z
          .object({ scope: z.string().optional(), serviceAccountEmail: z.string().optional() })
          .strict()
          .optional(),
        oidcToken: z
          .object({ audience: z.string().optional(), serviceAccountEmail: z.string().optional() })
          .strict()
          .optional(),
        uri: z.string().optional(),
      })
      .strict()
      .optional(),
    legacyAppEngineCron: z.boolean().optional(),
    name: z.string().optional(),
    pubsubTarget: z
      .object({
        attributes: z.record(z.string()).optional(),
        data: z.string().optional(),
        topicName: z.string().optional(),
      })
      .strict()
      .optional(),
    retryConfig: z
      .object({
        maxBackoffDuration: z.string().optional(),
        maxDoublings: z.number().int().optional(),
        maxRetryDuration: z.string().optional(),
        minBackoffDuration: z.string().optional(),
        retryCount: z.number().int().min(0).max(5).optional(),
      })
      .strict()
      .optional(),
    schedule: z.string().optional(),
    timeZone: z.string().optional(),
  })
  .strict();

const deleteJobSchema = z
  .object({ name: resourceNameSchema, legacyAppEngineCron: z.boolean().optional(), ...commonQueryShape })
  .strict();
const getJobSchema = z.object({ name: resourceNameSchema, ...commonQueryShape }).strict();
const updateJobSchema = z
  .object({ name: resourceNameSchema, job: jobSchema, updateMask: z.string().min(1).optional(), ...commonQueryShape })
  .strict();
const listLocationsSchema = z
  .object({
    name: resourceNameSchema,
    filter: z.string().optional(),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
    ...commonQueryShape,
  })
  .strict();
const pauseJobSchema = z
  .object({ name: resourceNameSchema, body: z.object({}).strict().optional(), ...commonQueryShape })
  .strict();
const resumeJobSchema = z
  .object({ name: resourceNameSchema, body: z.object({}).strict().optional(), ...commonQueryShape })
  .strict();
const runJobSchema = z
  .object({
    name: resourceNameSchema,
    body: z.object({ legacyAppEngineCron: z.boolean().optional() }).strict().optional(),
    ...commonQueryShape,
  })
  .strict();
const listJobsSchema = z
  .object({
    parent: resourceNameSchema,
    filter: z.string().optional(),
    legacyAppEngineCron: z.boolean().optional(),
    pageSize: z.number().int().positive().max(500).optional(),
    pageToken: z.string().optional(),
    ...commonQueryShape,
  })
  .strict();
const createJobSchema = z.object({ parent: resourceNameSchema, job: jobSchema, ...commonQueryShape }).strict();

/** Fields of the Google common query block, typed for the SDK. */
interface CommonInput {
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
}

function googleQuery(input: CommonInput): GoogleQuery {
  return {
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
    xgafv: input.xgafv,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "cloudscheduler_projects_locations_jobs_delete",
      description: "Deletes a Cloud Scheduler job (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "cloudscheduler.projects.locations.jobs.delete",
      inputSchema: deleteJobSchema,
      handler: (input) =>
        run(deleteJobSchema, input, async (parsed): Promise<Empty> =>
          client.deleteJob(parsed.name, {
            ...googleQuery(parsed),
            legacyAppEngineCron: parsed.legacyAppEngineCron,
          })
        ),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_get",
      description: "Gets a Cloud Scheduler job (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "cloudscheduler.projects.locations.jobs.get",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(getJobSchema, input, async (parsed): Promise<Job> => client.getJob(parsed.name, googleQuery(parsed))),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_patch",
      description: "Updates a Cloud Scheduler job, returning the updated Job (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "cloudscheduler.projects.locations.jobs.patch",
      inputSchema: updateJobSchema,
      handler: (input) =>
        run(updateJobSchema, input, async (parsed): Promise<Job> =>
          client.updateJob(parsed.name, parsed.job, {
            ...googleQuery(parsed),
            updateMask: parsed.updateMask,
          })
        ),
    },
    {
      name: "cloudscheduler_projects_locations_list",
      description: "Lists information about the supported locations for this service (GET /v1beta1/{name}/locations).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "cloudscheduler.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations(parsed.name, {
            ...googleQuery(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_pause",
      description: "Pauses a job so it stops executing until resumed (POST /v1beta1/{name}:pause).",
      method: "POST",
      path: "/v1beta1/{name}:pause",
      operationId: "cloudscheduler.projects.locations.jobs.pause",
      inputSchema: pauseJobSchema,
      handler: (input) =>
        run(pauseJobSchema, input, async (parsed): Promise<Job> => {
          const body: PauseJobRequest = { ...(parsed.body ?? {}) };
          return client.pauseJob(parsed.name, body, googleQuery(parsed));
        }),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_resume",
      description: "Resumes a paused job, re-enabling its schedule (POST /v1beta1/{name}:resume).",
      method: "POST",
      path: "/v1beta1/{name}:resume",
      operationId: "cloudscheduler.projects.locations.jobs.resume",
      inputSchema: resumeJobSchema,
      handler: (input) =>
        run(resumeJobSchema, input, async (parsed): Promise<Job> => {
          const body: ResumeJobRequest = { ...(parsed.body ?? {}) };
          return client.resumeJob(parsed.name, body, googleQuery(parsed));
        }),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_run",
      description: "Forces a job to run now, even if it is already running (POST /v1beta1/{name}:run).",
      method: "POST",
      path: "/v1beta1/{name}:run",
      operationId: "cloudscheduler.projects.locations.jobs.run",
      inputSchema: runJobSchema,
      handler: (input) =>
        run(runJobSchema, input, async (parsed): Promise<Job> => {
          const body: RunJobRequest = { ...(parsed.body ?? {}) };
          return client.runJob(parsed.name, body, googleQuery(parsed));
        }),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_list",
      description: "Lists the jobs in a location (GET /v1beta1/{parent}/jobs).",
      method: "GET",
      path: "/v1beta1/{parent}/jobs",
      operationId: "cloudscheduler.projects.locations.jobs.list",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<ListJobsResponse> =>
          client.listJobs(parsed.parent, {
            ...googleQuery(parsed),
            filter: parsed.filter,
            legacyAppEngineCron: parsed.legacyAppEngineCron,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cloudscheduler_projects_locations_jobs_create",
      description: "Creates a job in the given location (POST /v1beta1/{parent}/jobs).",
      method: "POST",
      path: "/v1beta1/{parent}/jobs",
      operationId: "cloudscheduler.projects.locations.jobs.create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed): Promise<Job> =>
          client.createJob(parsed.parent, parsed.job, googleQuery(parsed))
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
