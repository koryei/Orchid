import { z } from "zod";
import {
  ApiError,
  DatalakeJobClient,
  type ClientOptions,
  type JobDataPath,
  type JobInfoListResult,
  type JobInformation,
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

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-job-2015-11-01-preview-swagger";
const SERVER_VERSION = "2015-11-01-preview";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2015-11-01-preview");

const jobIdentitySchema = z.string().min(1).describe("Job identity (a GUID)");

const jobParamsShape = {
  jobIdentity: jobIdentitySchema,
  apiVersion: apiVersionSchema,
};

const jobPropertiesSchema = z
  .object({
    script: z.string().describe("The U-SQL or Hive script to run"),
    type: z.string().min(1).describe("Job type discriminator, e.g. USql or Hive"),
    runtimeVersion: z.string().optional().describe("Runtime version of the engine to use"),
    compileMode: z.enum(["Semantic", "Full", "SingleBox"]).optional().describe("Compile mode"),
    resources: z
      .array(
        z
          .object({
            name: z.string().optional(),
            resourcePath: z.string().optional(),
            type: z.enum(["VertexResource", "StatisticsResource"]).optional(),
          })
          .strict()
      )
      .optional()
      .describe("Resources required by the job"),
  })
  .strict();

const jobInformationSchema = z
  .object({
    name: z.string().min(1).describe("Friendly name of the job"),
    type: z.enum(["USql", "Hive"]).describe("Job type"),
    properties: jobPropertiesSchema,
    jobId: z.string().optional().describe("Unique job identifier (a GUID)"),
    degreeOfParallelism: z.number().int().positive().optional(),
    degreeOfParallelismPercent: z.number().optional(),
    priority: z.number().int().positive().optional(),
    submitter: z.string().optional(),
  })
  .strict();

const buildJobSchema = z
  .object({
    body: jobInformationSchema.describe("The job to build"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const listJobsSchema = z
  .object({
    filter: z.string().optional().describe("OData filter"),
    top: z.number().int().optional().describe("Number of items to return"),
    skip: z.number().int().optional().describe("Number of items to skip"),
    expand: z.string().optional().describe("OData expansion"),
    select: z.string().optional().describe("OData select statement"),
    orderby: z.string().optional().describe("OData orderBy clause"),
    count: z.boolean().optional().describe("Request a count of matching resources"),
    search: z.string().optional().describe("Free form search expression"),
    format: z.string().optional().describe("Return format"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getJobSchema = z.object(jobParamsShape).strict();

const createJobSchema = z
  .object({
    body: jobInformationSchema.describe("The job to submit"),
    ...jobParamsShape,
  })
  .strict();

const cancelJobSchema = z.object(jobParamsShape).strict();

const getDebugDataPathSchema = z.object(jobParamsShape).strict();

const getStatisticsSchema = z.object(jobParamsShape).strict();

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
export function createMcpTools(client: DatalakeJobClient): readonly McpTool[] {
  return [
    {
      name: "job_build",
      description:
        "Build (compile) a Data Lake Analytics job for correctness and validation via POST /BuildJob.",
      method: "POST",
      path: "/BuildJob",
      operationId: "Job_Build",
      inputSchema: buildJobSchema,
      handler: (input) =>
        run(buildJobSchema, input, async (parsed): Promise<JobInformation> =>
          client.buildJob({ body: parsed.body as JobInformation, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "job_list",
      description:
        "List the jobs of the account with OData paging options via GET /Jobs.",
      method: "GET",
      path: "/Jobs",
      operationId: "Job_List",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<JobInfoListResult> =>
          client.listJobs({
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            expand: parsed.expand,
            select: parsed.select,
            orderby: parsed.orderby,
            count: parsed.count,
            search: parsed.search,
            format: parsed.format,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "job_get",
      description: "Get the job information for a job ID via GET /Jobs/{jobIdentity}.",
      method: "GET",
      path: "/Jobs/{jobIdentity}",
      operationId: "Job_Get",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(getJobSchema, input, async (parsed): Promise<JobInformation> =>
          client.getJob({ jobIdentity: parsed.jobIdentity, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "job_create",
      description: "Submit a job to the account via PUT /Jobs/{jobIdentity}.",
      method: "PUT",
      path: "/Jobs/{jobIdentity}",
      operationId: "Job_Create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed): Promise<JobInformation> =>
          client.createJob({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
            body: parsed.body as JobInformation,
          })
        ),
    },
    {
      name: "job_cancel",
      description: "Cancel the running job specified by the job ID via POST /Jobs/{jobIdentity}/CancelJob.",
      method: "POST",
      path: "/Jobs/{jobIdentity}/CancelJob",
      operationId: "Job_Cancel",
      inputSchema: cancelJobSchema,
      handler: (input) =>
        run(cancelJobSchema, input, async (parsed): Promise<{ cancelled: boolean }> => {
          await client.cancelJob({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
          });
          return { cancelled: true };
        }),
    },
    {
      name: "job_get_debug_data_path",
      description:
        "Get the U-SQL job debug data information for a job ID via POST /Jobs/{jobIdentity}/GetDebugDataPath.",
      method: "POST",
      path: "/Jobs/{jobIdentity}/GetDebugDataPath",
      operationId: "Job_GetDebugDataPath",
      inputSchema: getDebugDataPathSchema,
      handler: (input) =>
        run(getDebugDataPathSchema, input, async (parsed): Promise<JobDataPath> =>
          client.getDebugDataPath({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "job_get_statistics",
      description: "Get statistics of the specified job via POST /Jobs/{jobIdentity}/GetStatistics.",
      method: "POST",
      path: "/Jobs/{jobIdentity}/GetStatistics",
      operationId: "Job_GetStatistics",
      inputSchema: getStatisticsSchema,
      handler: (input) =>
        run(getStatisticsSchema, input, async (parsed): Promise<JobStatistics> =>
          client.getStatistics({
            jobIdentity: parsed.jobIdentity,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DatalakeJobClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DatalakeJobClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DatalakeJobClient());

export type { ClientOptions };
