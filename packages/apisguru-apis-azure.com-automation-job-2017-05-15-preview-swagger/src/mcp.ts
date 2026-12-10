import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Job,
  type JobCreateParameters,
  type JobListResultV2,
  type JobScopeParams,
  type JobStream,
  type JobStreamListResult,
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

/** Semantic MCP server exposing every operation of the Automation job RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-job-2017-05-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const JOBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs";
const JOB_PATH = `${JOBS_PATH}/{jobName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-05-15-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the automation account");

const jobNameSchema = z.string().min(1).describe("The job name");

const clientRequestIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Identifies this specific client request, sent as the clientRequestId header");

const filterSchema = z.string().min(1).optional().describe("The filter to apply on the operation");

const scopeFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
  apiVersion: apiVersionSchema,
  clientRequestId: clientRequestIdSchema,
};

const jobNameFields = { ...scopeFields, jobName: jobNameSchema };

const jobListSchema = z.object({ ...scopeFields, filter: filterSchema }).strict();

const jobGetSchema = z.object(jobNameFields).strict();

const runbookAssociationSchema = z
  .object({
    name: z.string().min(1).describe("Gets or sets the name of the runbook"),
  })
  .strict();

const jobCreateSchema = z
  .object({
    ...jobNameFields,
    body: z
      .object({
        properties: z
          .object({
            parameters: z
              .record(z.string())
              .optional()
              .describe("Gets or sets the parameters of the job"),
            runOn: z
              .string()
              .optional()
              .describe("Gets or sets the runOn which specifies the group name where the job is to be executed"),
            runbook: runbookAssociationSchema
              .optional()
              .describe("The runbook property associated with the entity"),
          })
          .strict()
          .describe("The parameters supplied to the create job operation"),
      })
      .strict(),
  })
  .strict();

const jobOutputStreamSchema = z.object(jobNameFields).strict();

const jobStreamListSchema = z.object({ ...jobNameFields, filter: filterSchema }).strict();

const jobStreamGetSchema = z
  .object({ ...jobNameFields, jobStreamId: z.string().min(1).describe("The job stream id") })
  .strict();

const jobActionSchema = z.object(jobNameFields).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined || data === null) {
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

interface ScopeInput {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  apiVersion?: string;
  clientRequestId?: string;
}

function scopeOf(parsed: ScopeInput): JobScopeParams {
  const out: JobScopeParams = {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    automationAccountName: parsed.automationAccountName,
  };
  const withOptionals = out as {
    subscriptionId: string;
    resourceGroupName: string;
    automationAccountName: string;
    apiVersion?: string;
    clientRequestId?: string;
  };
  if (parsed.apiVersion !== undefined) withOptionals.apiVersion = parsed.apiVersion;
  if (parsed.clientRequestId !== undefined) withOptionals.clientRequestId = parsed.clientRequestId;
  return withOptionals;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "job_list_by_automation_account",
      description: `Retrieve a list of jobs from GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "Job_ListByAutomationAccount",
      inputSchema: jobListSchema,
      handler: (input) =>
        run(jobListSchema, input, async (parsed): Promise<JobListResultV2> => {
          const params = { ...scopeOf(parsed), filter: parsed.filter };
          return client.jobListByAutomationAccount(params);
        }),
    },
    {
      name: "job_get",
      description: `Retrieve the job identified by job name from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Job_Get",
      inputSchema: jobGetSchema,
      handler: (input) =>
        run(jobGetSchema, input, async (parsed): Promise<Job> =>
          client.jobGet({ ...scopeOf(parsed), jobName: parsed.jobName })
        ),
    },
    {
      name: "job_create",
      description: `Create a job of the runbook with PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "Job_Create",
      inputSchema: jobCreateSchema,
      handler: (input) =>
        run(jobCreateSchema, input, async (parsed): Promise<Job> =>
          client.jobCreate({ ...scopeOf(parsed), jobName: parsed.jobName }, parsed.body as JobCreateParameters)
        ),
    },
    {
      name: "job_get_output",
      description: `Retrieve the job output identified by job name from GET ${JOB_PATH}/output.`,
      method: "GET",
      path: `${JOB_PATH}/output`,
      operationId: "Job_GetOutput",
      inputSchema: jobOutputStreamSchema,
      handler: (input) =>
        run(jobOutputStreamSchema, input, async (parsed): Promise<string> =>
          client.jobGetOutput({ ...scopeOf(parsed), jobName: parsed.jobName })
        ),
    },
    {
      name: "job_get_runbook_content",
      description: `Retrieve the runbook content of the job identified by job name from GET ${JOB_PATH}/runbookContent.`,
      method: "GET",
      path: `${JOB_PATH}/runbookContent`,
      operationId: "Job_GetRunbookContent",
      inputSchema: jobOutputStreamSchema,
      handler: (input) =>
        run(jobOutputStreamSchema, input, async (parsed): Promise<string> =>
          client.jobGetRunbookContent({ ...scopeOf(parsed), jobName: parsed.jobName })
        ),
    },
    {
      name: "job_resume",
      description: `Resume the job identified by jobName with POST ${JOB_PATH}/resume.`,
      method: "POST",
      path: `${JOB_PATH}/resume`,
      operationId: "Job_Resume",
      inputSchema: jobActionSchema,
      handler: (input) =>
        run(jobActionSchema, input, async (parsed): Promise<void> =>
          client.jobResume({ ...scopeOf(parsed), jobName: parsed.jobName })
        ),
    },
    {
      name: "job_stop",
      description: `Stop the job identified by jobName with POST ${JOB_PATH}/stop.`,
      method: "POST",
      path: `${JOB_PATH}/stop`,
      operationId: "Job_Stop",
      inputSchema: jobActionSchema,
      handler: (input) =>
        run(jobActionSchema, input, async (parsed): Promise<void> =>
          client.jobStop({ ...scopeOf(parsed), jobName: parsed.jobName })
        ),
    },
    {
      name: "job_suspend",
      description: `Suspend the job identified by job name with POST ${JOB_PATH}/suspend.`,
      method: "POST",
      path: `${JOB_PATH}/suspend`,
      operationId: "Job_Suspend",
      inputSchema: jobActionSchema,
      handler: (input) =>
        run(jobActionSchema, input, async (parsed): Promise<void> =>
          client.jobSuspend({ ...scopeOf(parsed), jobName: parsed.jobName })
        ),
    },
    {
      name: "job_stream_list_by_job",
      description: `Retrieve a list of job streams identified by job name from GET ${JOB_PATH}/streams.`,
      method: "GET",
      path: `${JOB_PATH}/streams`,
      operationId: "JobStream_ListByJob",
      inputSchema: jobStreamListSchema,
      handler: (input) =>
        run(jobStreamListSchema, input, async (parsed): Promise<JobStreamListResult> => {
          const params = { ...scopeOf(parsed), jobName: parsed.jobName, filter: parsed.filter };
          return client.jobStreamListByJob(params);
        }),
    },
    {
      name: "job_stream_get",
      description: `Retrieve the job stream identified by job stream id from GET ${JOB_PATH}/streams/{jobStreamId}.`,
      method: "GET",
      path: `${JOB_PATH}/streams/{jobStreamId}`,
      operationId: "JobStream_Get",
      inputSchema: jobStreamGetSchema,
      handler: (input) =>
        run(jobStreamGetSchema, input, async (parsed): Promise<JobStream> =>
          client.jobStreamGet({
            ...scopeOf(parsed),
            jobName: parsed.jobName,
            jobStreamId: parsed.jobStreamId,
          })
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
