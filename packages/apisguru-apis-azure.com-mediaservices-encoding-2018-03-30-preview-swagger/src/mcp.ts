import { z } from "zod";
import {
  ApiError,
  MediaServicesClient,
  type ClientOptions,
  type Job,
  type JobCollection,
  type Transform,
  type TransformCollection,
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

/** Semantic MCP server exposing every operation of the encoding API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-encoding-2018-03-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}";
const TRANSFORMS_PATH = `${BASE_PATH}/transforms`;
const TRANSFORM_PATH = `${TRANSFORMS_PATH}/{transformName}`;
const JOBS_PATH = `${TRANSFORM_PATH}/jobs`;
const JOB_PATH = `${JOBS_PATH}/{jobName}`;
const CANCEL_JOB_PATH = `${JOB_PATH}/cancelJob`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription.");
const accountNameSchema = z.string().min(1).describe("The Media Services account name.");
const transformNameSchema = z.string().min(1).describe("The Transform name.");
const jobNameSchema = z.string().min(1).describe("The Job name.");
const apiVersionSchema = z
  .string()
  .optional()
  .describe("The Version of the API to be used with the client request (default 2018-03-30-preview).");
const filterSchema = z.string().optional().describe("Restricts the set of items returned.");
const topSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Limits the number of items returned from a collection.");
const skipSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Excludes the first n items of the queried collection from the result.");

const accountShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const listSchema = z
  .object({
    ...accountShape,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
  })
  .strict();

const transformSchema = z
  .object({
    ...accountShape,
    transformName: transformNameSchema,
  })
  .strict();

const transformBodySchema = z
  .object({
    ...accountShape,
    transformName: transformNameSchema,
    body: z
      .object({
        properties: z
          .object({
            description: z.string().optional(),
            outputs: z
              .array(
                z
                  .object({
                    onError: z.enum(["StopProcessingJob", "ContinueJob"]).optional(),
                    relativePriority: z.enum(["Low", "Normal", "High"]).optional(),
                    preset: z.record(z.unknown()).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The Transform request payload."),
  })
  .strict();

const jobsListSchema = z
  .object({
    ...accountShape,
    transformName: transformNameSchema,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
  })
  .strict();

const jobSchema = z
  .object({
    ...accountShape,
    transformName: transformNameSchema,
    jobName: jobNameSchema,
  })
  .strict();

const jobBodySchema = z
  .object({
    ...accountShape,
    transformName: transformNameSchema,
    jobName: jobNameSchema,
    body: z
      .object({
        properties: z
          .object({
            description: z.string().optional(),
            priority: z.enum(["Low", "Normal", "High"]).optional(),
            input: z.record(z.unknown()).optional(),
            outputs: z.array(z.record(z.unknown())).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The Job request payload."),
  })
  .strict();

type ListInput = z.infer<typeof listSchema>;
type TransformInput = z.infer<typeof transformSchema>;
type TransformBodyInput = z.infer<typeof transformBodySchema>;
type JobsListInput = z.infer<typeof jobsListSchema>;
type JobInput = z.infer<typeof jobSchema>;
type JobBodyInput = z.infer<typeof jobBodySchema>;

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
export function createMcpTools(client: MediaServicesClient): readonly McpTool[] {
  return [
    {
      name: "transforms_list",
      description: `Lists the Transforms in the account from GET ${TRANSFORMS_PATH}.`,
      method: "GET",
      path: TRANSFORMS_PATH,
      operationId: "Transforms_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed: ListInput): Promise<TransformCollection> =>
          client.listTransforms({ ...parsed })
        ),
    },
    {
      name: "transforms_delete",
      description: `Deletes a Transform with DELETE ${TRANSFORM_PATH}.`,
      method: "DELETE",
      path: TRANSFORM_PATH,
      operationId: "Transforms_Delete",
      inputSchema: transformSchema,
      handler: (input) =>
        run(transformSchema, input, async (parsed: TransformInput): Promise<undefined> =>
          client.deleteTransform({ ...parsed })
        ),
    },
    {
      name: "transforms_get",
      description: `Gets a Transform from GET ${TRANSFORM_PATH}.`,
      method: "GET",
      path: TRANSFORM_PATH,
      operationId: "Transforms_Get",
      inputSchema: transformSchema,
      handler: (input) =>
        run(transformSchema, input, async (parsed: TransformInput): Promise<Transform> =>
          client.getTransform({ ...parsed })
        ),
    },
    {
      name: "transforms_update",
      description: `Updates a Transform with PATCH ${TRANSFORM_PATH}.`,
      method: "PATCH",
      path: TRANSFORM_PATH,
      operationId: "Transforms_Update",
      inputSchema: transformBodySchema,
      handler: (input) =>
        run(transformBodySchema, input, async (parsed: TransformBodyInput): Promise<Transform> =>
          client.updateTransform({ ...parsed })
        ),
    },
    {
      name: "transforms_create_or_update",
      description: `Creates or updates a Transform with PUT ${TRANSFORM_PATH}.`,
      method: "PUT",
      path: TRANSFORM_PATH,
      operationId: "Transforms_CreateOrUpdate",
      inputSchema: transformBodySchema,
      handler: (input) =>
        run(transformBodySchema, input, async (parsed: TransformBodyInput): Promise<Transform> =>
          client.createOrUpdateTransform({ ...parsed })
        ),
    },
    {
      name: "jobs_list",
      description: `Lists all of the Jobs for the Transform from GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "Jobs_List",
      inputSchema: jobsListSchema,
      handler: (input) =>
        run(jobsListSchema, input, async (parsed: JobsListInput): Promise<JobCollection> =>
          client.listJobs({ ...parsed })
        ),
    },
    {
      name: "jobs_delete",
      description: `Deletes a Job with DELETE ${JOB_PATH}.`,
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<undefined> =>
          client.deleteJob({ ...parsed })
        ),
    },
    {
      name: "jobs_get",
      description: `Gets a Job from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<Job> => client.getJob({ ...parsed })),
    },
    {
      name: "jobs_create",
      description: `Creates a Job with PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "Jobs_Create",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed: JobBodyInput): Promise<Job> =>
          client.createJob({ ...parsed })
        ),
    },
    {
      name: "jobs_cancel_job",
      description: `Cancels a Job with POST ${CANCEL_JOB_PATH}.`,
      method: "POST",
      path: CANCEL_JOB_PATH,
      operationId: "Jobs_CancelJob",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<undefined> =>
          client.cancelJob({ ...parsed })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MediaServicesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MediaServicesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MediaServicesClient());

export type { ClientOptions };
