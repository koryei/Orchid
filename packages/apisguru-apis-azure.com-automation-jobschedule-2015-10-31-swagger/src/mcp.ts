import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JobSchedule,
  type JobScheduleCreateParameters,
  type JobScheduleListResult,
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

/** Semantic MCP server exposing every operation of the Job Schedule API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-jobschedule-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const JOBSCHEDULES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobSchedules";
const JOBSCHEDULE_PATH = `${JOBSCHEDULES_PATH}/{jobScheduleId}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify Microsoft Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
  apiVersion: z.string().min(1).optional().describe("Client Api Version, defaults to 2015-10-31."),
};

const runbookSchema = z
  .object({ name: z.string().optional().describe("Gets or sets the name of the runbook.") })
  .strict();

const scheduleSchema = z
  .object({ name: z.string().optional().describe("Gets or sets the name of the Schedule.") })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const refSchema = z.object({ ...scopeShape, jobScheduleId: z.string().uuid().describe("The job schedule name.") }).strict();

const createSchema = z
  .object({
    ...scopeShape,
    jobScheduleId: z.string().uuid().describe("The job schedule name."),
    body: z
      .object({
        properties: z
          .object({
            parameters: z.record(z.string()).optional().describe("Gets or sets a list of job properties."),
            runOn: z
              .string()
              .optional()
              .describe("Gets or sets the hybrid worker group that the scheduled job should run on."),
            runbook: runbookSchema,
            schedule: scheduleSchema,
          })
          .strict(),
      })
      .strict()
      .describe("The parameters supplied to the create job schedule operation."),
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
      name: "job_schedule_list_by_automation_account",
      description: "Retrieve a list of job schedules from GET /jobSchedules.",
      method: "GET",
      path: JOBSCHEDULES_PATH,
      operationId: "JobSchedule_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<JobScheduleListResult> =>
          client.listJobSchedules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "job_schedule_get",
      description: "Retrieve the job schedule identified by job schedule name from GET /jobSchedules/{jobScheduleId}.",
      method: "GET",
      path: JOBSCHEDULE_PATH,
      operationId: "JobSchedule_Get",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<JobSchedule> =>
          client.getJobSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            jobScheduleId: parsed.jobScheduleId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "job_schedule_create",
      description: "Create a job schedule from PUT /jobSchedules/{jobScheduleId}.",
      method: "PUT",
      path: JOBSCHEDULE_PATH,
      operationId: "JobSchedule_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<JobSchedule> => {
          const body: JobScheduleCreateParameters = {
            properties: {
              parameters: parsed.body.properties.parameters,
              runOn: parsed.body.properties.runOn,
              runbook: parsed.body.properties.runbook,
              schedule: parsed.body.properties.schedule,
            },
          };
          return client.createJobSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            jobScheduleId: parsed.jobScheduleId,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "job_schedule_delete",
      description: "Delete the job schedule identified by job schedule name from DELETE /jobSchedules/{jobScheduleId}.",
      method: "DELETE",
      path: JOBSCHEDULE_PATH,
      operationId: "JobSchedule_Delete",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<string> => {
          await client.deleteJobSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            jobScheduleId: parsed.jobScheduleId,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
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

export type { ClientOptions };
