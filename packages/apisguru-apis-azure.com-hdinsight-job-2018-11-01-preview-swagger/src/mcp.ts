import { z } from "zod";
import {
  ApiError,
  HdInsightJobClient,
  type AppState,
  type JobDetailRootJsonObject,
  type JobListJsonObject,
  type JobSubmissionJsonResponse,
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

/** Semantic MCP server exposing every operation of the HDInsight Job client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-job-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const HIVE_PATH = "/templeton/v1/hive";
const JOBS_PATH = "/templeton/v1/jobs";
const JOB_PATH = `${JOBS_PATH}/{jobId}`;
const JOBS_AFTER_ID_PATH = `${JOBS_PATH}?op=LISTAFTERID`;
const MAPREDUCE_JAR_PATH = "/templeton/v1/mapreduce/jar";
const MAPREDUCE_STREAMING_PATH = "/templeton/v1/mapreduce/streaming";
const PIG_PATH = "/templeton/v1/pig";
const SQOOP_PATH = "/templeton/v1/sqoop";
const APP_STATE_PATH = "/ws/v1/cluster/apps/{appId}/state";

const userNameSchema = z.string().min(1).describe("The user name used for running job (user.name)");

const showallSchema = z
  .literal("true")
  .describe("If set to 'true', returns all jobs the user has permission to view");

const fieldsSchema = z
  .literal("*")
  .describe("If set to '*', returns full details of the job; currently only '*' is supported");

const jobIdSchema = z.string().min(1).describe("The id of the job");

const appIdSchema = z.string().min(1).describe("The application id of the job");

const userShape = { userName: userNameSchema };

const listSchema = z.object({ ...userShape, showall: showallSchema, fields: fieldsSchema }).strict();

const getJobSchema = z
  .object({ ...userShape, jobId: jobIdSchema, fields: fieldsSchema })
  .strict();

const killJobSchema = z.object({ ...userShape, jobId: jobIdSchema }).strict();

const listAfterIdSchema = z
  .object({
    ...userShape,
    jobid: z.string().min(1).optional().describe("JobId from where to list jobs"),
    numrecords: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Number of jobs to fetch"),
    showall: showallSchema,
    fields: fieldsSchema,
  })
  .strict();

const submitSchema = z
  .object({
    ...userShape,
    body: z
      .string()
      .min(1)
      .describe("The content of the job request (JSON or plain text as accepted by Templeton)"),
    contentType: z
      .string()
      .min(1)
      .optional()
      .describe("Overrides the Content-Type declared by the operation"),
  })
  .strict();

const appStateSchema = z.object({ appId: appIdSchema }).strict();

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
export function createMcpTools(client: HdInsightJobClient): readonly McpTool[] {
  return [
    {
      name: "job_submit_hive",
      description: `Submit a Hive job to an HDInsight cluster via POST ${HIVE_PATH}.`,
      method: "POST",
      path: HIVE_PATH,
      operationId: "Job_SubmitHiveJob",
      inputSchema: submitSchema,
      handler: (input) =>
        run(submitSchema, input, async (parsed): Promise<JobSubmissionJsonResponse> =>
          client.submitHiveJob({
            userName: parsed.userName,
            body: parsed.body,
            contentType: parsed.contentType,
          })
        ),
    },
    {
      name: "job_list",
      description: `Get the list of jobs from the HDInsight cluster via GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "Job_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<JobListJsonObject[]> =>
          client.listJobs({
            userName: parsed.userName,
            showall: parsed.showall,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "job_kill",
      description: `Initiate cancel on a running job via DELETE ${JOB_PATH}.`,
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Job_Kill",
      inputSchema: killJobSchema,
      handler: (input) =>
        run(killJobSchema, input, async (parsed): Promise<JobDetailRootJsonObject> =>
          client.killJob({ userName: parsed.userName, jobId: parsed.jobId })
        ),
    },
    {
      name: "job_get",
      description: `Get job details from the HDInsight cluster via GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Job_Get",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(getJobSchema, input, async (parsed): Promise<JobDetailRootJsonObject> =>
          client.getJob({ userName: parsed.userName, jobId: parsed.jobId, fields: parsed.fields })
        ),
    },
    {
      name: "job_list_after_job_id",
      description: `Get numrecords jobs after jobid via GET ${JOBS_AFTER_ID_PATH}.`,
      method: "GET",
      path: JOBS_AFTER_ID_PATH,
      operationId: "Job_ListAfterJobId",
      inputSchema: listAfterIdSchema,
      handler: (input) =>
        run(listAfterIdSchema, input, async (parsed): Promise<JobListJsonObject[]> =>
          client.listJobsAfterJobId({
            userName: parsed.userName,
            jobid: parsed.jobid,
            numrecords: parsed.numrecords,
            showall: parsed.showall,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "job_submit_mapreduce",
      description: `Submit a MapReduce job to an HDInsight cluster via POST ${MAPREDUCE_JAR_PATH}.`,
      method: "POST",
      path: MAPREDUCE_JAR_PATH,
      operationId: "Job_SubmitMapReduceJob",
      inputSchema: submitSchema,
      handler: (input) =>
        run(submitSchema, input, async (parsed): Promise<JobSubmissionJsonResponse> =>
          client.submitMapReduceJob({
            userName: parsed.userName,
            body: parsed.body,
            contentType: parsed.contentType,
          })
        ),
    },
    {
      name: "job_submit_mapreduce_streaming",
      description: `Submit a MapReduce streaming job via POST ${MAPREDUCE_STREAMING_PATH}.`,
      method: "POST",
      path: MAPREDUCE_STREAMING_PATH,
      operationId: "Job_SubmitMapReduceStreamingJob",
      inputSchema: submitSchema,
      handler: (input) =>
        run(submitSchema, input, async (parsed): Promise<JobSubmissionJsonResponse> =>
          client.submitMapReduceStreamingJob({
            userName: parsed.userName,
            body: parsed.body,
            contentType: parsed.contentType,
          })
        ),
    },
    {
      name: "job_submit_pig",
      description: `Submit a Pig job to an HDInsight cluster via POST ${PIG_PATH}.`,
      method: "POST",
      path: PIG_PATH,
      operationId: "Job_SubmitPigJob",
      inputSchema: submitSchema,
      handler: (input) =>
        run(submitSchema, input, async (parsed): Promise<JobSubmissionJsonResponse> =>
          client.submitPigJob({
            userName: parsed.userName,
            body: parsed.body,
            contentType: parsed.contentType,
          })
        ),
    },
    {
      name: "job_submit_sqoop",
      description: `Submit a Sqoop job to an HDInsight cluster via POST ${SQOOP_PATH}.`,
      method: "POST",
      path: SQOOP_PATH,
      operationId: "Job_SubmitSqoopJob",
      inputSchema: submitSchema,
      handler: (input) =>
        run(submitSchema, input, async (parsed): Promise<JobSubmissionJsonResponse> =>
          client.submitSqoopJob({
            userName: parsed.userName,
            body: parsed.body,
            contentType: parsed.contentType,
          })
        ),
    },
    {
      name: "job_get_app_state",
      description: `Get application state from the HDInsight cluster via GET ${APP_STATE_PATH}.`,
      method: "GET",
      path: APP_STATE_PATH,
      operationId: "Job_GetAppState",
      inputSchema: appStateSchema,
      handler: (input) =>
        run(appStateSchema, input, async (parsed): Promise<AppState> =>
          client.getAppState({ appId: parsed.appId })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HdInsightJobClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HdInsightJobClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HdInsightJobClient());
