import { z } from "zod";
import {
  JobClient,
  type ClientOptions,
  type JobDataPath,
  type JobInfoListResult,
  type JobInformation,
  type JobStatistics,
} from "./client.js";

const JobPropertiesInput = z
  .object({
    runtimeVersion: z.string().optional().describe("Runtime version of the Data Lake Analytics engine."),
    script: z.string().describe("The script to run."),
    type: z.string().describe("Job type discriminator, for example USql or Hive."),
  })
  .strict();

const JobInformationInput = z
  .object({
    name: z.string().describe("Friendly name of the job."),
    type: z.enum(["USql", "Hive"]).describe("Job type of the job."),
    properties: JobPropertiesInput.describe("Job type specific properties."),
    jobId: z.string().optional().describe("The job's unique identifier (a GUID)."),
    degreeOfParallelism: z.number().int().optional().describe("Degree of parallelism. Must be greater than 0."),
    degreeOfParallelismPercent: z.number().optional().describe("Degree of parallelism in percentage."),
    priority: z.number().int().optional().describe("Priority value. Lower numbers have higher priority."),
    logFilePatterns: z.array(z.string()).optional().describe("Log file name patterns to find in the log folder."),
    submitter: z.string().optional().describe("The user or account that submitted the job."),
  })
  .strict();

const JobIdentityInput = z
  .object({
    jobIdentity: z.string().min(1).describe("Job information id (a GUID)."),
    apiVersion: z.string().optional().describe("Client api version, defaults to 2016-03-20-preview."),
  })
  .strict();

const CreateJobInput = z
  .object({
    jobIdentity: z.string().min(1).describe("The job id (a GUID) for the job being submitted."),
    jobInformation: JobInformationInput.describe("The parameters to submit a job."),
    apiVersion: z.string().optional().describe("Client api version, defaults to 2016-03-20-preview."),
  })
  .strict();

const BuildJobInput = z
  .object({
    jobInformation: JobInformationInput.describe("The parameters to build a job."),
    apiVersion: z.string().optional().describe("Client api version, defaults to 2016-03-20-preview."),
  })
  .strict();

const ListJobsInput = z
  .object({
    filter: z.string().optional().describe("OData filter."),
    top: z.number().int().optional().describe("The number of items to return."),
    skip: z.number().int().optional().describe("The number of items to skip over before returning elements."),
    expand: z.string().optional().describe("OData expansion."),
    select: z.string().optional().describe("OData select statement."),
    orderby: z.string().optional().describe("OrderBy clause."),
    count: z.boolean().optional().describe("Request a count of the matching resources."),
    search: z.string().optional().describe("Free form search expression."),
    format: z.string().optional().describe("Return format for the response."),
    apiVersion: z.string().optional().describe("Client api version, defaults to 2016-03-20-preview."),
  })
  .strict();

export { BuildJobInput, CreateJobInput, JobIdentityInput, JobInformationInput, JobPropertiesInput, ListJobsInput };

export type JobIdentityToolInput = z.infer<typeof JobIdentityInput>;
export type CreateJobToolInput = z.infer<typeof CreateJobInput>;
export type BuildJobToolInput = z.infer<typeof BuildJobInput>;
export type ListJobsToolInput = z.infer<typeof ListJobsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}) {
  const client = new JobClient(options);

  const buildJob: McpTool<BuildJobToolInput, JobInformation> = {
    name: "job_build",
    description: "Builds (compiles) the specified job for job correctness and validation.",
    method: "POST",
    path: "/BuildJob",
    operationId: "Job_Build",
    inputSchema: BuildJobInput,
    handler: async (input) => {
      const parsed = BuildJobInput.parse(input);
      return client.buildJob(parsed.jobInformation as JobInformation, parsed.apiVersion);
    },
  };

  const listJobs: McpTool<ListJobsToolInput, JobInfoListResult> = {
    name: "job_list",
    description: "Lists the jobs, if any, associated with the specified Data Lake Analytics account.",
    method: "GET",
    path: "/Jobs",
    operationId: "Job_List",
    inputSchema: ListJobsInput,
    handler: async (input) => {
      const parsed = ListJobsInput.parse(input);
      return client.listJobs(parsed);
    },
  };

  const getJob: McpTool<JobIdentityToolInput, JobInformation> = {
    name: "job_get",
    description: "Gets the job information for the specified job id.",
    method: "GET",
    path: "/Jobs/{jobIdentity}",
    operationId: "Job_Get",
    inputSchema: JobIdentityInput,
    handler: async (input) => {
      const parsed = JobIdentityInput.parse(input);
      return client.getJob({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion });
    },
  };

  const createJob: McpTool<CreateJobToolInput, JobInformation> = {
    name: "job_create",
    description: "Submits a job to the specified Data Lake Analytics account.",
    method: "PUT",
    path: "/Jobs/{jobIdentity}",
    operationId: "Job_Create",
    inputSchema: CreateJobInput,
    handler: async (input) => {
      const parsed = CreateJobInput.parse(input);
      return client.createJob({
        jobIdentity: parsed.jobIdentity,
        jobInformation: parsed.jobInformation as JobInformation,
        apiVersion: parsed.apiVersion,
      });
    },
  };

  const cancelJob: McpTool<JobIdentityToolInput, void> = {
    name: "job_cancel",
    description: "Cancels the running job specified by the job id.",
    method: "POST",
    path: "/Jobs/{jobIdentity}/CancelJob",
    operationId: "Job_Cancel",
    inputSchema: JobIdentityInput,
    handler: async (input) => {
      const parsed = JobIdentityInput.parse(input);
      await client.cancelJob({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion });
    },
  };

  const getDebugDataPath: McpTool<JobIdentityToolInput, JobDataPath> = {
    name: "job_get_debug_data_path",
    description: "Gets the job debug data information specified by the job id.",
    method: "POST",
    path: "/Jobs/{jobIdentity}/GetDebugDataPath",
    operationId: "Job_GetDebugDataPath",
    inputSchema: JobIdentityInput,
    handler: async (input) => {
      const parsed = JobIdentityInput.parse(input);
      return client.getDebugDataPath({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion });
    },
  };

  const getStatistics: McpTool<JobIdentityToolInput, JobStatistics> = {
    name: "job_get_statistics",
    description: "Gets statistics of the specified job.",
    method: "GET",
    path: "/Jobs/{jobIdentity}/GetStatistics",
    operationId: "Job_GetStatistics",
    inputSchema: JobIdentityInput,
    handler: async (input) => {
      const parsed = JobIdentityInput.parse(input);
      return client.getStatistics({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion });
    },
  };

  return [buildJob, listJobs, getJob, createJob, cancelJob, getDebugDataPath, getStatistics] as const;
}

export const MCP_TOOLS = createTools();

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
