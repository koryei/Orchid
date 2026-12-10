/**
 * Semantic MCP server for the AWS IoT Jobs Data Plane API (2017-09-29).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { IotJobsDataClient, type JsonObject, type JobExecutionStatus } from "./client";

const thingNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9:_-]+$/)
  .describe("The name of the thing that is executing the job.");

const jobIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The unique identifier assigned to this job when it was created.");

const statusDetailsSchema = z
  .record(z.string().min(1).max(1024))
  .describe("A collection of name/value pairs that describe the execution status.");

const stepTimeoutSchema = z
  .number()
  .int()
  .positive()
  .describe("Minutes this device has to finish execution before the status becomes TIMED_OUT.");

const executionNumberSchema = z
  .number()
  .int()
  .describe("A number that identifies a particular job execution on a particular device.");

const jobExecutionStatusSchema = z
  .enum([
    "QUEUED",
    "IN_PROGRESS",
    "SUCCEEDED",
    "FAILED",
    "TIMED_OUT",
    "REJECTED",
    "REMOVED",
    "CANCELED",
  ])
  .describe("Lifecycle status of the job execution.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IotJobsDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IotJobsDataClient) => Promise<unknown>;
}

let sharedClient: IotJobsDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IotJobsDataClient {
  if (sharedClient === null) {
    sharedClient = new IotJobsDataClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: IotJobsDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeJobExecution",
    description: "Gets details of a job execution for a thing, optionally including the job document.",
    method: "GET",
    path: "/things/{thingName}/jobs/{jobId}",
    inputSchema: z.object({
      thingName: thingNameSchema,
      jobId: jobIdSchema,
      includeJobDocument: z
        .boolean()
        .optional()
        .describe("When true the response contains the job document. Default false."),
      executionNumber: executionNumberSchema.optional(),
    }),
    handler: (input, client) => client.describeJobExecution(input),
  }),
  defineTool({
    name: "UpdateJobExecution",
    description: "Updates the status of a job execution, optionally returning execution state.",
    method: "POST",
    path: "/things/{thingName}/jobs/{jobId}",
    inputSchema: z.object({
      thingName: thingNameSchema,
      jobId: jobIdSchema,
      status: jobExecutionStatusSchema,
      statusDetails: statusDetailsSchema.optional(),
      stepTimeoutInMinutes: stepTimeoutSchema.optional(),
      expectedVersion: z
        .number()
        .int()
        .describe("Expected current version; a mismatch is rejected with a VersionMismatch error.")
        .optional(),
      includeJobExecutionState: z.boolean().optional(),
      includeJobDocument: z.boolean().optional(),
      executionNumber: executionNumberSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateJobExecution({
        ...input,
        status: input.status as JobExecutionStatus,
      }),
  }),
  defineTool({
    name: "GetPendingJobExecutions",
    description: "Gets the list of all jobs for a thing that are not in a terminal status.",
    method: "GET",
    path: "/things/{thingName}/jobs",
    inputSchema: z.object({ thingName: thingNameSchema }),
    handler: (input, client) => client.getPendingJobExecutions(input),
  }),
  defineTool({
    name: "StartNextPendingJobExecution",
    description: "Gets and starts the next pending (IN_PROGRESS or QUEUED) job execution for a thing.",
    method: "PUT",
    path: "/things/{thingName}/jobs/$next",
    inputSchema: z.object({
      thingName: thingNameSchema,
      statusDetails: statusDetailsSchema.optional(),
      stepTimeoutInMinutes: stepTimeoutSchema.optional(),
    }),
    handler: (input, client) => client.startNextPendingJobExecution(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: IotJobsDataClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
