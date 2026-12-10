import { z } from "zod";
import {
  ApiError,
  DataLakeAnalyticsJobClient,
  type BuildJobParameters,
  type CreateJobParameters,
  type JobDataPath,
  type JobInfoListResult,
  type JobInformation,
  type JobPipelineInformation,
  type JobPipelineInformationListResult,
  type JobRecurrenceInformation,
  type JobRecurrenceInformationListResult,
  type JobStatistics,
  type UpdateJobParameters,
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

/** Semantic MCP server exposing every operation of the job service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-job-2017-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const JOB_PATH = "/jobs/{jobIdentity}";
const PIPELINE_PATH = "/pipelines/{pipelineIdentity}";
const RECURRENCE_PATH = "/recurrences/{recurrenceIdentity}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version query parameter, e.g. 2017-09-01-preview");

const jobIdentitySchema = z.string().uuid().describe("Job identifier (GUID)");
const pipelineIdentitySchema = z.string().uuid().describe("Pipeline identifier (GUID)");
const recurrenceIdentitySchema = z.string().uuid().describe("Recurrence identifier (GUID)");

const dateTimeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Date-time filter; startDateTime and endDateTime can be no more than 30 days apart");

const createJobPropertiesSchema = z
  .object({
    runtimeVersion: z.string().optional().describe("The runtime version of the engine to use"),
    script: z.string().describe("The script to run (maximum script size is 3 MB)"),
    type: z.string().describe("The job type of the current job (Hive, USql, or Scope)"),
  })
  .strict()
  .describe("The common job properties for job submission");

const jobTypeSchema = z.enum(["USql", "Hive", "Scope"]).describe("The job type of the current job");

const relationshipPropertiesSchema = z
  .object({
    pipelineId: z.string().uuid().optional().describe("The job relationship pipeline identifier"),
    pipelineName: z.string().max(260).optional().describe("The friendly name of the pipeline"),
    pipelineUri: z.string().optional().describe("The pipeline uri of the originating service"),
    recurrenceId: z.string().uuid().optional().describe("The recurrence identifier"),
    recurrenceName: z.string().max(260).optional().describe("The friendly name of the recurrence"),
    runId: z.string().uuid().optional().describe("The run identifier of the pipeline iteration"),
  })
  .strict()
  .describe("Job relationship information properties");

const buildSchema = z
  .object({
    name: z.string().optional().describe("The friendly name of the job to build"),
    type: jobTypeSchema,
    properties: createJobPropertiesSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = z
  .object({
    filter: z.string().optional().describe("OData filter"),
    top: z.number().int().min(1).optional().describe("The number of items to return"),
    skip: z.number().int().min(1).optional().describe("The number of items to skip over"),
    select: z.string().optional().describe("OData Select statement"),
    orderby: z.string().optional().describe("OrderBy clause"),
    count: z.boolean().optional().describe("Request a count of the matching resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobIdentityShape = { jobIdentity: jobIdentitySchema, apiVersion: apiVersionSchema };

const jobIdentitySchemaObject = z.object(jobIdentityShape).strict();

const updateSchema = z
  .object({
    ...jobIdentityShape,
    body: z
      .object({
        degreeOfParallelism: z.number().int().optional().describe("The degree of parallelism used for this job"),
        degreeOfParallelismPercent: z.number().optional().describe("The degree of parallelism in percentage"),
        priority: z.number().int().optional().describe("The priority value for the current job"),
        tags: z.record(z.string()).optional().describe("Key-value pairs adding metadata to the job"),
      })
      .strict()
      .describe("The parameters to update a job"),
  })
  .strict();

const createSchema = z
  .object({
    ...jobIdentityShape,
    body: z
      .object({
        name: z.string().describe("The friendly name of the job to submit"),
        type: jobTypeSchema,
        properties: createJobPropertiesSchema,
        degreeOfParallelism: z.number().int().optional().describe("The degree of parallelism to use"),
        degreeOfParallelismPercent: z.number().optional().describe("The degree of parallelism in percentage"),
        logFilePatterns: z.array(z.string()).optional().describe("Log file name patterns to find in logFolder"),
        priority: z.number().int().optional().describe("The priority value for the current job"),
        related: relationshipPropertiesSchema.optional(),
      })
      .strict()
      .describe("The parameters to submit a job"),
  })
  .strict();

const pipelineListSchema = z
  .object({ startDateTime: dateTimeSchema, endDateTime: dateTimeSchema, apiVersion: apiVersionSchema })
  .strict();

const pipelineSchema = z
  .object({
    pipelineIdentity: pipelineIdentitySchema,
    startDateTime: dateTimeSchema,
    endDateTime: dateTimeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const recurrenceListSchema = z
  .object({ startDateTime: dateTimeSchema, endDateTime: dateTimeSchema, apiVersion: apiVersionSchema })
  .strict();

const recurrenceSchema = z
  .object({
    recurrenceIdentity: recurrenceIdentitySchema,
    startDateTime: dateTimeSchema,
    endDateTime: dateTimeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
export function createMcpTools(client: DataLakeAnalyticsJobClient): readonly McpTool[] {
  return [
    {
      name: "job_build",
      description: `Builds (compiles) a job for correctness and validation via POST /buildJob.`,
      method: "POST",
      path: "/buildJob",
      operationId: "Job_Build",
      inputSchema: buildSchema,
      handler: (input) =>
        run(buildSchema, input, async (parsed): Promise<JobInformation> => {
          const body: BuildJobParameters = {
            name: parsed.name,
            type: parsed.type,
            properties: parsed.properties,
          };
          return client.jobBuild(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "job_list",
      description: "Lists the jobs, if any, associated with the specified account via GET /jobs.",
      method: "GET",
      path: "/jobs",
      operationId: "Job_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<JobInfoListResult> =>
          client.jobList({
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            select: parsed.select,
            orderby: parsed.orderby,
            count: parsed.count,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "job_get",
      description: `Gets the job information for the specified job ID via GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Job_Get",
      inputSchema: jobIdentitySchemaObject,
      handler: (input) =>
        run(jobIdentitySchemaObject, input, async (parsed): Promise<JobInformation> =>
          client.jobGet({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "job_update",
      description: `Updates the job information for the specified job ID via PATCH ${JOB_PATH}.`,
      method: "PATCH",
      path: JOB_PATH,
      operationId: "Job_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<JobInformation> => {
          const body: UpdateJobParameters = {
            degreeOfParallelism: parsed.body.degreeOfParallelism,
            degreeOfParallelismPercent: parsed.body.degreeOfParallelismPercent,
            priority: parsed.body.priority,
            tags: parsed.body.tags,
          };
          return client.jobUpdate({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "job_create",
      description: `Submits a job to the specified account via PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "Job_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<JobInformation> => {
          const body: CreateJobParameters = {
            name: parsed.body.name,
            type: parsed.body.type,
            properties: parsed.body.properties,
            degreeOfParallelism: parsed.body.degreeOfParallelism,
            degreeOfParallelismPercent: parsed.body.degreeOfParallelismPercent,
            logFilePatterns: parsed.body.logFilePatterns,
            priority: parsed.body.priority,
            related: parsed.body.related,
          };
          return client.jobCreate({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "job_cancel",
      description: `Cancels the running job specified by the job ID via POST ${JOB_PATH}/CancelJob.`,
      method: "POST",
      path: `${JOB_PATH}/CancelJob`,
      operationId: "Job_Cancel",
      inputSchema: jobIdentitySchemaObject,
      handler: (input) =>
        run(jobIdentitySchemaObject, input, async (parsed): Promise<void> =>
          client.jobCancel({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "job_get_debug_data_path",
      description: `Gets the job debug data information via GET ${JOB_PATH}/GetDebugDataPath.`,
      method: "GET",
      path: `${JOB_PATH}/GetDebugDataPath`,
      operationId: "Job_GetDebugDataPath",
      inputSchema: jobIdentitySchemaObject,
      handler: (input) =>
        run(jobIdentitySchemaObject, input, async (parsed): Promise<JobDataPath> =>
          client.jobGetDebugDataPath({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "job_get_statistics",
      description: `Gets statistics of the specified job via GET ${JOB_PATH}/GetStatistics.`,
      method: "GET",
      path: `${JOB_PATH}/GetStatistics`,
      operationId: "Job_GetStatistics",
      inputSchema: jobIdentitySchemaObject,
      handler: (input) =>
        run(jobIdentitySchemaObject, input, async (parsed): Promise<JobStatistics> =>
          client.jobGetStatistics({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "job_yield",
      description: `Pauses the specified job and places it back in the job queue via POST ${JOB_PATH}/YieldJob.`,
      method: "POST",
      path: `${JOB_PATH}/YieldJob`,
      operationId: "Job_Yield",
      inputSchema: jobIdentitySchemaObject,
      handler: (input) =>
        run(jobIdentitySchemaObject, input, async (parsed): Promise<void> =>
          client.jobYield({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "pipeline_list",
      description: "Lists all pipelines via GET /pipelines.",
      method: "GET",
      path: "/pipelines",
      operationId: "Pipeline_List",
      inputSchema: pipelineListSchema,
      handler: (input) =>
        run(pipelineListSchema, input, async (parsed): Promise<JobPipelineInformationListResult> =>
          client.pipelineList({
            startDateTime: parsed.startDateTime,
            endDateTime: parsed.endDateTime,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pipeline_get",
      description: `Gets the pipeline information for the specified pipeline ID via GET ${PIPELINE_PATH}.`,
      method: "GET",
      path: PIPELINE_PATH,
      operationId: "Pipeline_Get",
      inputSchema: pipelineSchema,
      handler: (input) =>
        run(pipelineSchema, input, async (parsed): Promise<JobPipelineInformation> =>
          client.pipelineGet({
            pipelineIdentity: parsed.pipelineIdentity,
            startDateTime: parsed.startDateTime,
            endDateTime: parsed.endDateTime,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "recurrence_list",
      description: "Lists all recurrences via GET /recurrences.",
      method: "GET",
      path: "/recurrences",
      operationId: "Recurrence_List",
      inputSchema: recurrenceListSchema,
      handler: (input) =>
        run(recurrenceListSchema, input, async (parsed): Promise<JobRecurrenceInformationListResult> =>
          client.recurrenceList({
            startDateTime: parsed.startDateTime,
            endDateTime: parsed.endDateTime,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "recurrence_get",
      description: `Gets the recurrence information for the specified recurrence ID via GET ${RECURRENCE_PATH}.`,
      method: "GET",
      path: RECURRENCE_PATH,
      operationId: "Recurrence_Get",
      inputSchema: recurrenceSchema,
      handler: (input) =>
        run(recurrenceSchema, input, async (parsed): Promise<JobRecurrenceInformation> =>
          client.recurrenceGet({
            recurrenceIdentity: parsed.recurrenceIdentity,
            startDateTime: parsed.startDateTime,
            endDateTime: parsed.endDateTime,
            apiVersion: parsed.apiVersion,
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
