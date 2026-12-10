import { z } from "zod";
import {
  ApiError,
  DscCompilationJobClient,
  type DscCompilationJob,
  type DscCompilationJobCreateParameters,
  type DscCompilationJobListResult,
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

/** Semantic MCP server exposing every operation of the DSC compilation job API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dsccompilationjob-2018-01-15-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Azure Resource group.");
const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account.");
const compilationJobNameSchema = z.string().min(1).describe("The DSC configuration compilation job name.");
const jobIdSchema = z.string().min(1).describe("The compilation job id (UUID).");
const jobStreamIdSchema = z.string().min(1).describe("The job stream id.");

const accountKeyShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
};

const configurationAssociationSchema = z
  .object({
    name: z.string().optional().describe("The name of the DSC configuration."),
  })
  .strict();

const createParametersSchema: z.ZodType<DscCompilationJobCreateParameters> = z
  .object({
    location: z.string().optional().describe("The location of the resource."),
    name: z.string().optional().describe("The name of the resource."),
    properties: z
      .object({
        configuration: configurationAssociationSchema.describe("The DSC configuration to compile."),
        incrementNodeConfigurationBuild: z
          .boolean()
          .optional()
          .describe("If a new build version of NodeConfiguration is required."),
        parameters: z
          .record(z.string())
          .optional()
          .describe("The parameters of the compilation job."),
      })
      .strict(),
    tags: z.record(z.string()).optional().describe("The tags attached to the resource."),
  })
  .strict();

const listJobsSchema = z
  .object({
    ...accountKeyShape,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const getJobSchema = z
  .object({
    ...accountKeyShape,
    compilationJobName: compilationJobNameSchema,
  })
  .strict();

const createJobSchema = z
  .object({
    ...accountKeyShape,
    compilationJobName: compilationJobNameSchema,
    body: createParametersSchema.describe("The parameters supplied to the create compilation job operation."),
  })
  .strict();

const listStreamsSchema = z
  .object({
    ...accountKeyShape,
    jobId: jobIdSchema,
  })
  .strict();

const getStreamSchema = z
  .object({
    ...accountKeyShape,
    jobId: jobIdSchema,
    jobStreamId: jobStreamIdSchema,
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
export function createMcpTools(client: DscCompilationJobClient): readonly McpTool[] {
  return [
    {
      name: "dsc_compilation_job_list_by_automation_account",
      description: "Retrieves a list of DSC compilation jobs in an automation account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/compilationjobs`,
      operationId: "DscCompilationJob_ListByAutomationAccount",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(
          listJobsSchema,
          input,
          async (parsed): Promise<DscCompilationJobListResult> =>
            client.listCompilationJobs(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "dsc_compilation_job_get",
      description: "Retrieves the DSC configuration compilation job identified by its name.",
      method: "GET",
      path: `${ACCOUNT_PATH}/compilationjobs/{compilationJobName}`,
      operationId: "DscCompilationJob_Get",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(
          getJobSchema,
          input,
          async (parsed): Promise<DscCompilationJob> =>
            client.getCompilationJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.compilationJobName
            )
        ),
    },
    {
      name: "dsc_compilation_job_create",
      description: "Creates the DSC compilation job of the configuration.",
      method: "PUT",
      path: `${ACCOUNT_PATH}/compilationjobs/{compilationJobName}`,
      operationId: "DscCompilationJob_Create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(
          createJobSchema,
          input,
          async (parsed): Promise<DscCompilationJob> =>
            client.createCompilationJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.compilationJobName,
              parsed.body
            )
        ),
    },
    {
      name: "dsc_compilation_job_stream_list_by_job",
      description: "Retrieves all the job streams for the compilation job.",
      method: "GET",
      path: `${ACCOUNT_PATH}/compilationjobs/{jobId}/streams`,
      operationId: "DscCompilationJobStream_ListByJob",
      inputSchema: listStreamsSchema,
      handler: (input) =>
        run(
          listStreamsSchema,
          input,
          async (parsed): Promise<JobStreamListResult> =>
            client.listJobStreams(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.jobId
            )
        ),
    },
    {
      name: "dsc_compilation_job_get_stream",
      description: "Retrieves the job stream identified by its job stream id.",
      method: "GET",
      path: `${ACCOUNT_PATH}/compilationjobs/{jobId}/streams/{jobStreamId}`,
      operationId: "DscCompilationJob_GetStream",
      inputSchema: getStreamSchema,
      handler: (input) =>
        run(
          getStreamSchema,
          input,
          async (parsed): Promise<JobStream> =>
            client.getJobStream(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.jobId,
              parsed.jobStreamId
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DscCompilationJobClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DscCompilationJobClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DscCompilationJobClient());
