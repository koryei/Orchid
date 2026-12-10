import { z } from "zod";
import {
  ListQueryParamsSchema,
  GoogleQueryParamsSchema,
  JobTemplateBodySchema,
  JobBodySchema,
  JobTemplateNameSchema,
  LocationNameSchema,
  type ListQueryParams,
  type GoogleQueryParams,
  type JobTemplateBody,
  type JobBody,
} from "./schemas.js";
import {
  TranscoderClient,
  type ClientOptions,
  type Empty,
  type Job,
  type JobTemplate,
  type ListJobsResponse,
  type ListJobTemplatesResponse,
} from "./client.js";

export * from "./schemas.js";

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<unknown>;
}

function clientFor(options: ClientOptions): TranscoderClient {
  return new TranscoderClient(options);
}

export const DeleteJobTemplateInput = z
  .object({
    name: JobTemplateNameSchema,
    allowMissing: z
      .boolean()
      .optional()
      .describe("If true and the job template is missing, the request succeeds without taking action."),
    params: GoogleQueryParamsSchema.optional().describe("Shared Google API query parameters."),
  })
  .strict();

export type DeleteJobTemplateInput = z.infer<typeof DeleteJobTemplateInput>;

export function createDeleteJobTemplateTool(
  options: ClientOptions = {},
): McpTool<DeleteJobTemplateInput> {
  return {
    name: "transcoder_delete_job_template",
    description:
      "Deletes a Transcoder job template. Uses DELETE /v1/{name} with an optional allowMissing flag.",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "transcoder.projects.locations.jobTemplates.delete",
    inputSchema: DeleteJobTemplateInput,
    handler: async (input: DeleteJobTemplateInput): Promise<Empty> => {
      const parsed = DeleteJobTemplateInput.parse(input);
      return clientFor(options).deleteJobTemplate(parsed.name, {
        allowMissing: parsed.allowMissing,
        params: parsed.params,
      });
    },
  };
}

export const GetJobTemplateInput = z
  .object({
    name: JobTemplateNameSchema,
    params: GoogleQueryParamsSchema.optional().describe("Shared Google API query parameters."),
  })
  .strict();

export type GetJobTemplateInput = z.infer<typeof GetJobTemplateInput>;

export function createGetJobTemplateTool(options: ClientOptions = {}): McpTool<GetJobTemplateInput> {
  return {
    name: "transcoder_get_job_template",
    description: "Returns the Transcoder job template data. Uses GET /v1/{name}.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "transcoder.projects.locations.jobTemplates.get",
    inputSchema: GetJobTemplateInput,
    handler: async (input: GetJobTemplateInput): Promise<JobTemplate> => {
      const parsed = GetJobTemplateInput.parse(input);
      return clientFor(options).getJobTemplate(parsed.name, { params: parsed.params });
    },
  };
}

export const ListJobTemplatesInput = z
  .object({
    parent: LocationNameSchema,
    query: ListQueryParamsSchema.optional().describe("Filtering, ordering and pagination parameters."),
    params: GoogleQueryParamsSchema.optional().describe("Shared Google API query parameters."),
  })
  .strict();

export type ListJobTemplatesInput = z.infer<typeof ListJobTemplatesInput>;

export function createListJobTemplatesTool(
  options: ClientOptions = {},
): McpTool<ListJobTemplatesInput> {
  return {
    name: "transcoder_list_job_templates",
    description: "Lists job templates in a region. Uses GET /v1/{parent}/jobTemplates.",
    method: "GET",
    path: "/v1/{parent}/jobTemplates",
    operationId: "transcoder.projects.locations.jobTemplates.list",
    inputSchema: ListJobTemplatesInput,
    handler: async (input: ListJobTemplatesInput): Promise<ListJobTemplatesResponse> => {
      const parsed = ListJobTemplatesInput.parse(input);
      const query: ListQueryParams = parsed.query ?? {};
      return clientFor(options).listJobTemplates(parsed.parent, {
        ...query,
        params: parsed.params,
      });
    },
  };
}

export const CreateJobTemplateInput = z
  .object({
    parent: LocationNameSchema,
    jobTemplateId: z
      .string()
      .min(4)
      .max(63)
      .regex(/^[a-zA-Z0-9]+$/, "must match a-zA-Z0-9 and be 4-63 characters")
      .optional()
      .describe("ID of the job template, becoming the final component of its resource name."),
    body: JobTemplateBodySchema.describe("JobTemplate resource to create."),
    params: GoogleQueryParamsSchema.optional().describe("Shared Google API query parameters."),
  })
  .strict();

export type CreateJobTemplateInput = z.infer<typeof CreateJobTemplateInput>;

export function createCreateJobTemplateTool(
  options: ClientOptions = {},
): McpTool<CreateJobTemplateInput> {
  return {
    name: "transcoder_create_job_template",
    description: "Creates a job template in a region. Uses POST /v1/{parent}/jobTemplates.",
    method: "POST",
    path: "/v1/{parent}/jobTemplates",
    operationId: "transcoder.projects.locations.jobTemplates.create",
    inputSchema: CreateJobTemplateInput,
    handler: async (input: CreateJobTemplateInput): Promise<JobTemplate> => {
      const parsed = CreateJobTemplateInput.parse(input);
      const body: JobTemplateBody = parsed.body;
      return clientFor(options).createJobTemplate(parsed.parent, body, {
        jobTemplateId: parsed.jobTemplateId,
        params: parsed.params,
      });
    },
  };
}

export const ListJobsInput = z
  .object({
    parent: LocationNameSchema,
    query: ListQueryParamsSchema.optional().describe("Filtering, ordering and pagination parameters."),
    params: GoogleQueryParamsSchema.optional().describe("Shared Google API query parameters."),
  })
  .strict();

export type ListJobsInput = z.infer<typeof ListJobsInput>;

export function createListJobsTool(options: ClientOptions = {}): McpTool<ListJobsInput> {
  return {
    name: "transcoder_list_jobs",
    description: "Lists transcoding jobs in a region. Uses GET /v1/{parent}/jobs.",
    method: "GET",
    path: "/v1/{parent}/jobs",
    operationId: "transcoder.projects.locations.jobs.list",
    inputSchema: ListJobsInput,
    handler: async (input: ListJobsInput): Promise<ListJobsResponse> => {
      const parsed = ListJobsInput.parse(input);
      const query: ListQueryParams = parsed.query ?? {};
      return clientFor(options).listJobs(parsed.parent, { ...query, params: parsed.params });
    },
  };
}

export const CreateJobInput = z
  .object({
    parent: LocationNameSchema,
    body: JobBodySchema.describe("Job resource to create and process."),
    params: GoogleQueryParamsSchema.optional().describe("Shared Google API query parameters."),
  })
  .strict();

export type CreateJobInput = z.infer<typeof CreateJobInput>;

export function createCreateJobTool(options: ClientOptions = {}): McpTool<CreateJobInput> {
  return {
    name: "transcoder_create_job",
    description: "Creates and starts a transcoding job in a region. Uses POST /v1/{parent}/jobs.",
    method: "POST",
    path: "/v1/{parent}/jobs",
    operationId: "transcoder.projects.locations.jobs.create",
    inputSchema: CreateJobInput,
    handler: async (input: CreateJobInput): Promise<Job> => {
      const parsed = CreateJobInput.parse(input);
      const body: JobBody = parsed.body;
      return clientFor(options).createJob(parsed.parent, body, { params: parsed.params });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = [
  createDeleteJobTemplateTool() as McpTool<unknown>,
  createGetJobTemplateTool() as McpTool<unknown>,
  createListJobTemplatesTool() as McpTool<unknown>,
  createCreateJobTemplateTool() as McpTool<unknown>,
  createListJobsTool() as McpTool<unknown>,
  createCreateJobTool() as McpTool<unknown>,
];

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
