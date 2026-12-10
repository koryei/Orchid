/**
 * Semantic MCP server for the Cloud Talent Solution API v3 (Google Jobs).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  JobsClient,
  type BatchDeleteJobsRequest,
  type CompleteQueryParams,
  type CreateClientEventRequest,
  type CreateCompanyRequest,
  type CreateJobRequest,
  type GlobalQueryParams,
  type JsonObject,
  type ListCompaniesParams,
  type ListJobsParams,
  type SearchJobsRequest,
  type UpdateJobRequest,
} from "./client.js";

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.unknown());

const globalParamsShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol for media, for example raw or multipart."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media, for example media or multipart."),
};

const optionalHeadersSchema = z
  .record(z.string())
  .optional()
  .describe("Extra HTTP headers merged over the client defaults.");

const callSchema = z
  .object({
    headers: optionalHeadersSchema,
  })
  .strict()
  .optional()
  .describe("Per-call options such as extra headers.");

const resourceNameField = (what: string) =>
  z
    .string()
    .min(1)
    .describe(
      `Required. The resource name of the ${what}. The format is "projects/{project_id}/jobs/{job_id}", for example "projects/api-test-project/jobs/1234".`
    );

const parentProjectField = z
  .string()
  .min(1)
  .describe(
    'Required. Resource name of the project. The format is "projects/{project_id}", for example "projects/api-test-project".'
  );

function withGlobalParams<T extends z.ZodRawShape>(shape: T) {
  return { ...shape, ...globalParamsShape };
}

const jobNameInputSchema = z
  .object(
    withGlobalParams({
      name: resourceNameField("job"),
      call: callSchema,
    })
  )
  .strict();

const patchJobInputSchema = z
  .object(
    withGlobalParams({
      name: resourceNameField("job"),
      body: jsonObjectSchema.describe("UpdateJobRequest with the Job to update and an optional updateMask."),
      call: callSchema,
    })
  )
  .strict();

const completeQueryInputSchema = z
  .object(
    withGlobalParams({
      name: parentProjectField,
      companyName: z
        .string()
        .optional()
        .describe('Optional. Restricts completion to the specified company, for example "projects/p/companies/foo".'),
      languageCode: z.string().max(255).optional().describe("Deprecated. Use languageCodes instead."),
      languageCodes: z.array(z.string()).optional().describe("Optional. The BCP-47 languages of the query."),
      pageSize: z
        .number()
        .int()
        .min(1)
        .max(10)
        .describe("Required. Completion result count. The maximum allowed page size is 10."),
      query: z.string().max(255).describe("Required. The query used to generate suggestions."),
      scope: z
        .enum(["COMPLETION_SCOPE_UNSPECIFIED", "TENANT", "PUBLIC"])
        .optional()
        .describe("Optional. The scope of the completion. Defaults to PUBLIC."),
      type: z
        .enum(["COMPLETION_TYPE_UNSPECIFIED", "JOB_TITLE", "COMPANY_NAME", "COMBINED"])
        .optional()
        .describe("Optional. The completion topic. Defaults to COMBINED."),
      call: callSchema,
    })
  )
  .strict();

const createClientEventInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      body: jsonObjectSchema.describe("CreateClientEventRequest with the ClientEvent to report."),
      call: callSchema,
    })
  )
  .strict();

const listCompaniesInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      pageSize: z.number().int().optional().describe("Optional. Maximum number of companies to return, at most 100."),
      pageToken: z.string().optional().describe("Optional. The starting indicator from which to return results."),
      requireOpenJobs: z
        .boolean()
        .optional()
        .describe("Optional. Set to true if the companies requested must have open jobs."),
      call: callSchema,
    })
  )
  .strict();

const createCompanyInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      body: jsonObjectSchema.describe("CreateCompanyRequest with the Company to create."),
      call: callSchema,
    })
  )
  .strict();

const listJobsInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      filter: z.string().optional().describe("Required. The filter string specifies the jobs to be enumerated."),
      jobView: z
        .enum(["JOB_VIEW_UNSPECIFIED", "JOB_VIEW_ID_ONLY", "JOB_VIEW_MINIMAL", "JOB_VIEW_SMALL", "JOB_VIEW_FULL"])
        .optional()
        .describe("Optional. The desired job attributes returned for jobs in the response."),
      pageSize: z.number().int().optional().describe("Optional. The maximum number of jobs returned per page."),
      pageToken: z.string().optional().describe("Optional. The starting point of a query result."),
      call: callSchema,
    })
  )
  .strict();

const createJobInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      body: jsonObjectSchema.describe("CreateJobRequest with the Job to create."),
      call: callSchema,
    })
  )
  .strict();

const batchDeleteJobsInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      body: jsonObjectSchema.describe("BatchDeleteJobsRequest with the filter selecting jobs to delete."),
      call: callSchema,
    })
  )
  .strict();

const searchJobsInputSchema = z
  .object(
    withGlobalParams({
      parent: parentProjectField,
      body: jsonObjectSchema.describe("SearchJobsRequest with the JobQuery, RequestMetadata and facets."),
      call: callSchema,
    })
  )
  .strict();

/** A tool exposed by the MCP server. */
export interface McpTool<Input> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Input>;
  handler: (input: Input, client?: JobsClient) => Promise<unknown>;
}

function makeTool<Input>(tool: McpTool<Input>): McpTool<Input> {
  return tool;
}

function globalParams(input: Record<string, unknown>): GlobalQueryParams {
  const params: GlobalQueryParams = {};
  for (const key of Object.keys(globalParamsShape) as (keyof GlobalQueryParams)[]) {
    const value = input[key];
    if (value !== undefined) {
      Object.assign(params, { [key]: value });
    }
  }
  return params;
}

/** Tool for `DELETE /v3/{name}`. */
export const deleteJobTool = makeTool({
  name: "jobs_deleteJob",
  description: "Deletes the specified job. The job becomes unsearchable shortly after the call.",
  method: "DELETE",
  path: "/v3/{name}",
  operationId: "jobs.projects.jobs.delete",
  inputSchema: jobNameInputSchema,
  handler: async (input: z.infer<typeof jobNameInputSchema>, client: JobsClient = new JobsClient()): Promise<unknown> =>
    client.deleteJob(input.name, { headers: input.call?.headers, params: globalParams(input) }),
});

/** Tool for `GET /v3/{name}`. */
export const getJobTool = makeTool({
  name: "jobs_getJob",
  description: "Retrieves the specified job, whose status is OPEN or recently EXPIRED within the last 90 days.",
  method: "GET",
  path: "/v3/{name}",
  operationId: "jobs.projects.jobs.get",
  inputSchema: jobNameInputSchema,
  handler: async (input: z.infer<typeof jobNameInputSchema>, client: JobsClient = new JobsClient()): Promise<unknown> =>
    client.getJob(input.name, { headers: input.call?.headers, params: globalParams(input) }),
});

/** Tool for `PATCH /v3/{name}`. */
export const patchJobTool = makeTool({
  name: "jobs_patchJob",
  description: "Updates the specified job. Updated contents become visible in search results shortly after.",
  method: "PATCH",
  path: "/v3/{name}",
  operationId: "jobs.projects.jobs.patch",
  inputSchema: patchJobInputSchema,
  handler: async (input: z.infer<typeof patchJobInputSchema>, client: JobsClient = new JobsClient()): Promise<unknown> =>
    client.patchJob(input.name, input.body as UpdateJobRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** Tool for `GET /v3/{name}:complete`. */
export const completeQueryTool = makeTool({
  name: "jobs_completeQuery",
  description: "Completes the specified prefix with keyword suggestions, for a job search auto-complete box.",
  method: "GET",
  path: "/v3/{name}:complete",
  operationId: "jobs.projects.complete",
  inputSchema: completeQueryInputSchema,
  handler: async (
    input: z.infer<typeof completeQueryInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> => {
    const params: CompleteQueryParams = {
      ...globalParams(input),
      query: input.query,
      pageSize: input.pageSize,
      companyName: input.companyName,
      languageCode: input.languageCode,
      languageCodes: input.languageCodes,
      scope: input.scope,
      type: input.type,
    };
    return client.completeQuery(input.name, params, { headers: input.call?.headers });
  },
});

/** Tool for `POST /v3/{parent}/clientEvents`. */
export const createClientEventTool = makeTool({
  name: "jobs_createClientEvent",
  description: "Reports events issued when an end user interacts with the customer application.",
  method: "POST",
  path: "/v3/{parent}/clientEvents",
  operationId: "jobs.projects.clientEvents.create",
  inputSchema: createClientEventInputSchema,
  handler: async (
    input: z.infer<typeof createClientEventInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> =>
    client.createClientEvent(input.parent, input.body as CreateClientEventRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** Tool for `GET /v3/{parent}/companies`. */
export const listCompaniesTool = makeTool({
  name: "jobs_listCompanies",
  description: "Lists all companies associated with the service account.",
  method: "GET",
  path: "/v3/{parent}/companies",
  operationId: "jobs.projects.companies.list",
  inputSchema: listCompaniesInputSchema,
  handler: async (
    input: z.infer<typeof listCompaniesInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> => {
    const params: ListCompaniesParams = {
      pageSize: input.pageSize,
      pageToken: input.pageToken,
      requireOpenJobs: input.requireOpenJobs,
    };
    return client.listCompanies(input.parent, params, {
      headers: input.call?.headers,
      params: globalParams(input),
    });
  },
});

/** Tool for `POST /v3/{parent}/companies`. */
export const createCompanyTool = makeTool({
  name: "jobs_createCompany",
  description: "Creates a new company entity.",
  method: "POST",
  path: "/v3/{parent}/companies",
  operationId: "jobs.projects.companies.create",
  inputSchema: createCompanyInputSchema,
  handler: async (
    input: z.infer<typeof createCompanyInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> =>
    client.createCompany(input.parent, input.body as CreateCompanyRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** Tool for `GET /v3/{parent}/jobs`. */
export const listJobsTool = makeTool({
  name: "jobs_listJobs",
  description: "Lists jobs by filter.",
  method: "GET",
  path: "/v3/{parent}/jobs",
  operationId: "jobs.projects.jobs.list",
  inputSchema: listJobsInputSchema,
  handler: async (input: z.infer<typeof listJobsInputSchema>, client: JobsClient = new JobsClient()): Promise<unknown> => {
    const params: ListJobsParams = {
      filter: input.filter,
      jobView: input.jobView,
      pageSize: input.pageSize,
      pageToken: input.pageToken,
    };
    return client.listJobs(input.parent, params, {
      headers: input.call?.headers,
      params: globalParams(input),
    });
  },
});

/** Tool for `POST /v3/{parent}/jobs`. */
export const createJobTool = makeTool({
  name: "jobs_createJob",
  description: "Creates a new job. The job typically becomes searchable within 10 seconds.",
  method: "POST",
  path: "/v3/{parent}/jobs",
  operationId: "jobs.projects.jobs.create",
  inputSchema: createJobInputSchema,
  handler: async (
    input: z.infer<typeof createJobInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> =>
    client.createJob(input.parent, input.body as CreateJobRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** Tool for `POST /v3/{parent}/jobs:batchDelete`. */
export const batchDeleteJobsTool = makeTool({
  name: "jobs_batchDeleteJobs",
  description: "Deletes a list of jobs selected by the given filter.",
  method: "POST",
  path: "/v3/{parent}/jobs:batchDelete",
  operationId: "jobs.projects.jobs.batchDelete",
  inputSchema: batchDeleteJobsInputSchema,
  handler: async (
    input: z.infer<typeof batchDeleteJobsInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> =>
    client.batchDeleteJobs(input.parent, input.body as BatchDeleteJobsRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** Tool for `POST /v3/{parent}/jobs:search`. */
export const searchJobsTool = makeTool({
  name: "jobs_searchJobs",
  description: "Searches for jobs using the provided SearchJobsRequest, honouring caller visibility.",
  method: "POST",
  path: "/v3/{parent}/jobs:search",
  operationId: "jobs.projects.jobs.search",
  inputSchema: searchJobsInputSchema,
  handler: async (
    input: z.infer<typeof searchJobsInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> =>
    client.searchJobs(input.parent, input.body as SearchJobsRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** Tool for `POST /v3/{parent}/jobs:searchForAlert`. */
export const searchJobsForAlertTool = makeTool({
  name: "jobs_searchJobsForAlert",
  description: "Searches for jobs targeting passive job seekers, such as email alert recipients.",
  method: "POST",
  path: "/v3/{parent}/jobs:searchForAlert",
  operationId: "jobs.projects.jobs.searchForAlert",
  inputSchema: searchJobsInputSchema,
  handler: async (
    input: z.infer<typeof searchJobsInputSchema>,
    client: JobsClient = new JobsClient()
  ): Promise<unknown> =>
    client.searchJobsForAlert(input.parent, input.body as SearchJobsRequest, {
      headers: input.call?.headers,
      params: globalParams(input),
    }),
});

/** All tools exposed by the Cloud Talent Solution MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool<unknown>[] = [
  deleteJobTool,
  getJobTool,
  patchJobTool,
  completeQueryTool,
  createClientEventTool,
  listCompaniesTool,
  createCompanyTool,
  listJobsTool,
  createJobTool,
  batchDeleteJobsTool,
  searchJobsTool,
  searchJobsForAlertTool,
] as McpTool<unknown>[];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(name: string, rawInput: unknown, client?: JobsClient): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data, client);
}
