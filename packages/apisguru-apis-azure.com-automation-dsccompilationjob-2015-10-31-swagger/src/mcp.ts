import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the DSC Compilation Job API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dsccompilationjob-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const JOBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription id");

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: z.string().min(1).max(90).describe("Name of an Azure Resource group"),
    automationAccountName: z.string().min(1).describe("The name of the automation account"),
  })
  .strict();

const compilationJobSchema = accountSchema
  .extend({
    compilationJobId: z.string().uuid().describe("The Dsc configuration compilation job id"),
  })
  .strict();

const jobSchema = accountSchema
  .extend({
    jobId: z.string().uuid().describe("The job id"),
  })
  .strict();

const jobStreamSchema = jobSchema
  .extend({
    jobStreamId: z.string().min(1).describe("The job stream id"),
  })
  .strict();

const listJobsSchema = accountSchema
  .extend({
    filter: z.string().min(1).optional().describe("The filter to apply on the operation"),
  })
  .strict();

const createSchema = compilationJobSchema
  .extend({
    parameters: z
      .object({
        location: z.string().min(1).optional().describe("The location of the resource"),
        name: z.string().min(1).optional().describe("The name of the resource"),
        tags: z.record(z.string()).optional().describe("Tags attached to the resource"),
        properties: z
          .object({
            configuration: z
              .object({ name: z.string().min(1).optional() })
              .strict()
              .describe("The Dsc configuration associated with the compilation job"),
            incrementNodeConfigurationBuild: z
              .boolean()
              .optional()
              .describe("If a new build version of NodeConfiguration is required"),
            parameters: z.record(z.string()).optional().describe("Parameters of the job"),
          })
          .strict(),
      })
      .strict()
      .optional()
      .describe("Request body; defaults to a job for the configuration named by configurationName"),
    configurationName: z
      .string()
      .min(1)
      .optional()
      .describe("Dsc configuration name used when no explicit request body is supplied"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "dsc_compilation_job_list_by_automation_account",
      description: "Retrieve a list of DSC compilation jobs from GET /compilationjobs.",
      method: "GET",
      path: JOBS_PATH,
      operationId: "DscCompilationJob_ListByAutomationAccount",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<DscCompilationJobListResult> =>
          client.listByAutomationAccount(parsed, { filter: parsed.filter })
        ),
    },
    {
      name: "dsc_compilation_job_get",
      description: "Retrieve the DSC configuration compilation job identified by job id from GET /compilationjobs/{compilationJobId}.",
      method: "GET",
      path: `${JOBS_PATH}/{compilationJobId}`,
      operationId: "DscCompilationJob_Get",
      inputSchema: compilationJobSchema,
      handler: (input) =>
        run(compilationJobSchema, input, async (parsed): Promise<DscCompilationJob> => client.get(parsed)),
    },
    {
      name: "dsc_compilation_job_create",
      description: "Create the DSC compilation job of the configuration via PUT /compilationjobs/{compilationJobId}.",
      method: "PUT",
      path: `${JOBS_PATH}/{compilationJobId}`,
      operationId: "DscCompilationJob_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DscCompilationJob> => {
          const body: DscCompilationJobCreateParameters =
            parsed.parameters === undefined
              ? {
                  properties: {
                    configuration: { name: parsed.configurationName ?? "DefaultConfiguration" },
                  },
                }
              : {
                  properties: parsed.parameters.properties,
                  ...(parsed.parameters.location === undefined ? {} : { location: parsed.parameters.location }),
                  ...(parsed.parameters.name === undefined ? {} : { name: parsed.parameters.name }),
                  ...(parsed.parameters.tags === undefined ? {} : { tags: parsed.parameters.tags }),
                };
          return client.create(parsed, body);
        }),
    },
    {
      name: "dsc_compilation_job_stream_list_by_job",
      description: "Retrieve all the job streams for the compilation job from GET /compilationjobs/{jobId}/streams/.",
      method: "GET",
      path: `${JOBS_PATH}/{jobId}/streams/`,
      operationId: "DscCompilationJobStream_ListByJob",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<JobStreamListResult> => client.listStreamsByJob(parsed)),
    },
    {
      name: "dsc_compilation_job_get_stream",
      description: "Retrieve the job stream identified by job stream id from GET /compilationjobs/{jobId}/streams/{jobStreamId}.",
      method: "GET",
      path: `${JOBS_PATH}/{jobId}/streams/{jobStreamId}`,
      operationId: "DscCompilationJob_GetStream",
      inputSchema: jobStreamSchema,
      handler: (input) =>
        run(jobStreamSchema, input, async (parsed): Promise<JobStream> => client.getStream(parsed)),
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
