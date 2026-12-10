import { z } from "zod";
import {
  DataLakeAnalyticsJobClient,
  ApiError,
  type JobDataPath,
  type JobInfoListResult,
  type JobInformation,
  type JobPipelineInformation,
  type JobPipelineInformationListResult,
  type JobRecurrenceInformation,
  type JobRecurrenceInformationListResult,
  type JobStatistics,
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

/** Semantic MCP server exposing every operation of the Data Lake Analytics Job API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-job-2016-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const jobIdentitySchema = z
  .string()
  .min(1)
  .describe("Job identifier. Uniquely identifies the job across all jobs submitted to the service.");
const pipelineIdentitySchema = z.string().min(1).describe("Pipeline ID.");
const recurrenceIdentitySchema = z.string().min(1).describe("Recurrence ID.");
const startDateTimeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The start date for the aggregation window (no more than 30 days before the end date).");
const endDateTimeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The end date for the aggregation window (no more than 30 days after the start date).");
const jobTypeSchema = z
  .enum(["USql", "Hive"])
  .describe("The job type of the current job (Hive or USql).");
const scriptSchema = z.string().min(1).describe("The script to run (maximum script size is 3 MB).");
const runtimeVersionSchema = z
  .string()
  .optional()
  .describe("The runtime version of the Data Lake Analytics engine to use for this job.");

const jobRelationshipSchema = z
  .object({
    pipelineId: z.string().optional().describe("The job relationship pipeline identifier (a GUID)."),
    pipelineName: z.string().max(260).optional().describe("The friendly name of the pipeline."),
    pipelineUri: z.string().optional().describe("The pipeline uri linking to the originating service."),
    recurrenceId: z
      .string()
      .min(1)
      .describe("The recurrence identifier (a GUID), unique per activity/script."),
    recurrenceName: z.string().max(260).optional().describe("The friendly recurrence name."),
    runId: z.string().optional().describe("The run identifier (a GUID) of this pipeline iteration."),
  })
  .strict();

const buildJobSchema = z
  .object({
    name: z.string().optional().describe("The friendly name of the job to build."),
    type: jobTypeSchema,
    script: scriptSchema,
    runtimeVersion: runtimeVersionSchema,
  })
  .strict();

const listJobsSchema = z
  .object({
    filter: z.string().optional().describe("OData filter."),
    top: z.number().int().min(1).optional().describe("The number of items to return."),
    skip: z.number().int().min(1).optional().describe("The number of items to skip over."),
    select: z.string().optional().describe("OData Select statement limiting returned properties."),
    orderby: z.string().optional().describe("OrderBy clause with optional asc/desc."),
    count: z.boolean().optional().describe("Request a count of the matching resources."),
  })
  .strict();

const jobIdentityOnlySchema = z.object({ jobIdentity: jobIdentitySchema }).strict();

const createJobSchema = z
  .object({
    jobIdentity: jobIdentitySchema,
    name: z.string().min(1).describe("The friendly name of the job to submit."),
    type: jobTypeSchema,
    script: scriptSchema,
    runtimeVersion: runtimeVersionSchema,
    degreeOfParallelism: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("The degree of parallelism used for this job."),
    degreeOfParallelismPercent: z
      .number()
      .positive()
      .optional()
      .describe("The degree of parallelism in percentage used for this job."),
    logFilePatterns: z
      .array(z.string())
      .optional()
      .describe("Log file name patterns to find in the log folder."),
    priority: z.number().int().positive().optional().describe("The priority value for this job."),
    related: jobRelationshipSchema.optional().describe("Job relationship information properties."),
  })
  .strict();

const timeRangeSchema = z
  .object({ startDateTime: startDateTimeSchema, endDateTime: endDateTimeSchema })
  .strict();

const pipelineGetSchema = z
  .object({
    pipelineIdentity: pipelineIdentitySchema,
    startDateTime: startDateTimeSchema,
    endDateTime: endDateTimeSchema,
  })
  .strict();

const recurrenceGetSchema = z
  .object({
    recurrenceIdentity: recurrenceIdentitySchema,
    startDateTime: startDateTimeSchema,
    endDateTime: endDateTimeSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataLakeAnalyticsJobClient): readonly McpTool[] {
  return [
    {
      name: "job_build",
      description:
        "Builds (compiles) the specified job in the specified Data Lake Analytics account for job correctness and validation.",
      method: "POST",
      path: "/BuildJob",
      operationId: "Job_Build",
      inputSchema: buildJobSchema,
      handler: (input) =>
        run(
          buildJobSchema,
          input,
          async (parsed): Promise<JobInformation> =>
            client.buildJob({
              name: parsed.name,
              type: parsed.type,
              properties: { script: parsed.script, type: parsed.type, runtimeVersion: parsed.runtimeVersion },
            })
        ),
    },
    {
      name: "job_list",
      description:
        "Lists the jobs, if any, associated with the specified Data Lake Analytics account, with OData paging options.",
      method: "GET",
      path: "/Jobs",
      operationId: "Job_List",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(
          listJobsSchema,
          input,
          async (parsed): Promise<JobInfoListResult> =>
            client.listJobs({
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              select: parsed.select,
              orderby: parsed.orderby,
              count: parsed.count,
            })
        ),
    },
    {
      name: "job_get",
      description: "Gets the job information for the specified job ID.",
      method: "GET",
      path: "/Jobs/{jobIdentity}",
      operationId: "Job_Get",
      inputSchema: jobIdentityOnlySchema,
      handler: (input) =>
        run(
          jobIdentityOnlySchema,
          input,
          async (parsed): Promise<JobInformation> => client.getJob(parsed.jobIdentity)
        ),
    },
    {
      name: "job_create",
      description: "Submits a job to the specified Data Lake Analytics account.",
      method: "PUT",
      path: "/Jobs/{jobIdentity}",
      operationId: "Job_Create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(
          createJobSchema,
          input,
          async (parsed): Promise<JobInformation> =>
            client.createJob(parsed.jobIdentity, {
              name: parsed.name,
              type: parsed.type,
              properties: { script: parsed.script, type: parsed.type, runtimeVersion: parsed.runtimeVersion },
              degreeOfParallelism: parsed.degreeOfParallelism,
              degreeOfParallelismPercent: parsed.degreeOfParallelismPercent,
              logFilePatterns: parsed.logFilePatterns,
              priority: parsed.priority,
              related: parsed.related,
            })
        ),
    },
    {
      name: "job_cancel",
      description: "Cancels the running job specified by the job ID.",
      method: "POST",
      path: "/Jobs/{jobIdentity}/CancelJob",
      operationId: "Job_Cancel",
      inputSchema: jobIdentityOnlySchema,
      handler: (input) =>
        run(jobIdentityOnlySchema, input, async (parsed): Promise<null> => {
          await client.cancelJob(parsed.jobIdentity);
          return null;
        }),
    },
    {
      name: "job_get_debug_data_path",
      description: "Gets the job debug data information specified by the job ID.",
      method: "GET",
      path: "/Jobs/{jobIdentity}/GetDebugDataPath",
      operationId: "Job_GetDebugDataPath",
      inputSchema: jobIdentityOnlySchema,
      handler: (input) =>
        run(
          jobIdentityOnlySchema,
          input,
          async (parsed): Promise<JobDataPath> => client.getDebugDataPath(parsed.jobIdentity)
        ),
    },
    {
      name: "job_get_statistics",
      description: "Gets statistics of the specified job.",
      method: "GET",
      path: "/Jobs/{jobIdentity}/GetStatistics",
      operationId: "Job_GetStatistics",
      inputSchema: jobIdentityOnlySchema,
      handler: (input) =>
        run(
          jobIdentityOnlySchema,
          input,
          async (parsed): Promise<JobStatistics> => client.getStatistics(parsed.jobIdentity)
        ),
    },
    {
      name: "pipeline_list",
      description: "Lists all pipelines, optionally aggregated over a date range.",
      method: "GET",
      path: "/pipelines",
      operationId: "Pipeline_List",
      inputSchema: timeRangeSchema,
      handler: (input) =>
        run(
          timeRangeSchema,
          input,
          async (parsed): Promise<JobPipelineInformationListResult> =>
            client.listPipelines({ startDateTime: parsed.startDateTime, endDateTime: parsed.endDateTime })
        ),
    },
    {
      name: "pipeline_get",
      description: "Gets the pipeline information for the specified pipeline ID.",
      method: "GET",
      path: "/pipelines/{pipelineIdentity}",
      operationId: "Pipeline_Get",
      inputSchema: pipelineGetSchema,
      handler: (input) =>
        run(
          pipelineGetSchema,
          input,
          async (parsed): Promise<JobPipelineInformation> =>
            client.getPipeline(parsed.pipelineIdentity, {
              startDateTime: parsed.startDateTime,
              endDateTime: parsed.endDateTime,
            })
        ),
    },
    {
      name: "recurrence_list",
      description: "Lists all recurrences, optionally aggregated over a date range.",
      method: "GET",
      path: "/recurrences",
      operationId: "Recurrence_List",
      inputSchema: timeRangeSchema,
      handler: (input) =>
        run(
          timeRangeSchema,
          input,
          async (parsed): Promise<JobRecurrenceInformationListResult> =>
            client.listRecurrences({ startDateTime: parsed.startDateTime, endDateTime: parsed.endDateTime })
        ),
    },
    {
      name: "recurrence_get",
      description: "Gets the recurrence information for the specified recurrence ID.",
      method: "GET",
      path: "/recurrences/{recurrenceIdentity}",
      operationId: "Recurrence_Get",
      inputSchema: recurrenceGetSchema,
      handler: (input) =>
        run(
          recurrenceGetSchema,
          input,
          async (parsed): Promise<JobRecurrenceInformation> =>
            client.getRecurrence(parsed.recurrenceIdentity, {
              startDateTime: parsed.startDateTime,
              endDateTime: parsed.endDateTime,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataLakeAnalyticsJobClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataLakeAnalyticsJobClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataLakeAnalyticsJobClient());
