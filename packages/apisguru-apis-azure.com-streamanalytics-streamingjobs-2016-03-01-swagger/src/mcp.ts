import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type OperationListResult,
  type StartStreamingJobParameters,
  type StreamingJob,
  type StreamingJobListResult,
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

/** Semantic MCP server exposing every operation of the Azure Stream Analytics streaming jobs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-streamanalytics-streamingjobs-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.StreamAnalytics/operations";
const JOBS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs";
const JOB_PATH = `${JOBS_PATH}/{jobName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("GUID which uniquely identifies the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-03-01)");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The $expand OData query parameter: comma-separated extra streaming job properties to include (e.g. inputs,outputs,transformation,functions)"
  );

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");

const jobNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the streaming job");

const skuSchema = z
  .object({
    name: z.enum(["Standard"]).optional().describe("The name of the SKU"),
  })
  .strict();

const streamingJobPropertiesSchema = z
  .object({
    compatibilityLevel: z.enum(["1.0"]).optional(),
    dataLocale: z.string().min(1).optional(),
    eventsLateArrivalMaxDelayInSeconds: z.number().int().optional(),
    eventsOutOfOrderMaxDelayInSeconds: z.number().int().optional(),
    eventsOutOfOrderPolicy: z.enum(["Adjust", "Drop"]).optional(),
    outputErrorPolicy: z.enum(["Stop", "Drop"]).optional(),
    outputStartMode: z.enum(["JobStartTime", "CustomTime", "LastOutputEventTime"]).optional(),
    outputStartTime: z.string().min(1).optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const streamingJobSchema = z
  .object({
    location: z.string().min(1).optional().describe("Resource location. Required on PUT requests"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: streamingJobPropertiesSchema.optional(),
  })
  .strict();

const startParametersSchema = z
  .object({
    outputStartMode: z.enum(["JobStartTime", "CustomTime", "LastOutputEventTime"]).optional(),
    outputStartTime: z.string().min(1).optional(),
  })
  .strict();

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createJobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    job: streamingJobSchema,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    ifNoneMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Set to '*' to allow creation but prevent updating an existing job"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateJobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    job: streamingJobSchema,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const startJobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    parameters: startParametersSchema.optional(),
    apiVersion: apiVersionSchema,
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
      name: "operations_list",
      description: "Lists all of the available Stream Analytics related operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "streaming_jobs_list",
      description: "Lists all of the streaming jobs in the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StreamAnalytics/streamingjobs",
      operationId: "StreamingJobs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<StreamingJobListResult> =>
          client.listStreamingJobs({ expand: parsed.expand, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "streaming_jobs_list_by_resource_group",
      description: "Lists all of the streaming jobs in the specified resource group.",
      method: "GET",
      path: JOBS_PATH,
      operationId: "StreamingJobs_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<StreamingJobListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, {
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_jobs_delete",
      description: "Deletes a streaming job (long running operation).",
      method: "DELETE",
      path: JOB_PATH,
      operationId: "StreamingJobs_Delete",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<null> => {
          await client.deleteJob(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "streaming_jobs_get",
      description: "Gets details about the specified streaming job.",
      method: "GET",
      path: JOB_PATH,
      operationId: "StreamingJobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<StreamingJob> =>
          client.get(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            { expand: parsed.expand, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "streaming_jobs_update",
      description:
        "Updates an existing streaming job, partially updating one or two properties without affecting the rest of the job definition.",
      method: "PATCH",
      path: JOB_PATH,
      operationId: "StreamingJobs_Update",
      inputSchema: updateJobSchema,
      handler: (input) =>
        run(updateJobSchema, input, async (parsed): Promise<StreamingJob> =>
          client.update(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            parsed.job,
            { ifMatch: parsed.ifMatch, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "streaming_jobs_create_or_replace",
      description: "Creates a streaming job or replaces an already existing streaming job (long running operation).",
      method: "PUT",
      path: JOB_PATH,
      operationId: "StreamingJobs_CreateOrReplace",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed): Promise<StreamingJob> =>
          client.createOrReplace(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            parsed.job,
            { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "streaming_jobs_start",
      description:
        "Starts a streaming job. Once a job is started it will start processing input events and produce output (long running operation).",
      method: "POST",
      path: `${JOB_PATH}/start`,
      operationId: "StreamingJobs_Start",
      inputSchema: startJobSchema,
      handler: (input) =>
        run(startJobSchema, input, async (parsed): Promise<null> => {
          const body: StartStreamingJobParameters | undefined = parsed.parameters;
          await client.start(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            body,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "streaming_jobs_stop",
      description:
        "Stops a running streaming job, causing it to stop processing input events and producing output (long running operation).",
      method: "POST",
      path: `${JOB_PATH}/stop`,
      operationId: "StreamingJobs_Stop",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<null> => {
          await client.stop(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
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
