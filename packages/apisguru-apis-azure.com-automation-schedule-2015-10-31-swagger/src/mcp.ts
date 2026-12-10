import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Schedule,
  type ScheduleCreateOrUpdateParameters,
  type ScheduleListResult,
  type ScheduleUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Automation Schedule API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-schedule-2015-10-31-swagger";
const SERVER_VERSION = "2015-10-31";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .optional()
  .describe("Name of an Azure resource group (defaults to the client one)");
const automationAccountName = z
  .string()
  .min(1)
  .optional()
  .describe("The automation account name (defaults to the client one)");
const scheduleName = z.string().min(1).describe("The schedule name");
const signal = z
  .instanceof(AbortSignal)
  .optional()
  .describe("Abort signal forwarded to the underlying HTTP request");

const scheduleDay = z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
const scheduleFrequency = z.enum(["OneTime", "Day", "Hour", "Week", "Month", "Minute"]);
const interval = z.union([z.number(), z.string()]).describe("The interval of the schedule");

const advancedSchedule = z
  .object({
    monthDays: z.array(z.number().int().min(1).max(31)).optional(),
    monthlyOccurrences: z
      .array(z.object({ day: scheduleDay.optional(), occurrence: z.number().int().min(1).max(5).optional() }).strict())
      .optional(),
    weekDays: z.array(z.string()).optional(),
  })
  .strict();

const createOrUpdateBody = z
  .object({
    name: z.string().min(1).describe("The name of the schedule"),
    properties: z
      .object({
        advancedSchedule: advancedSchedule.optional(),
        description: z.string().optional(),
        expiryTime: z.string().nullable().optional(),
        frequency: scheduleFrequency,
        interval: interval.optional(),
        startTime: z.string().min(1),
        timeZone: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const updateBody = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        description: z.string().optional(),
        isEnabled: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  automationAccountName,
};

const listSchema = z.object({ ...scopeShape, signal }).strict();
const getSchema = z.object({ ...scopeShape, scheduleName, signal }).strict();
const deleteSchema = z.object({ ...scopeShape, scheduleName, signal }).strict();
const updateSchema = z.object({ ...scopeShape, scheduleName, body: updateBody, signal }).strict();
const createSchema = z.object({ ...scopeShape, scheduleName, body: createOrUpdateBody, signal }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules";
const ITEM_PATH = `${COLLECTION_PATH}/{scheduleName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "schedule_list_by_automation_account",
      description: "Retrieve a list of schedules of an automation account, following the nextLink paging field.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Schedule_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ScheduleListResult> =>
          client.listSchedules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "schedule_delete",
      description: "Delete the schedule identified by schedule name.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Schedule_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            scheduleName: parsed.scheduleName,
            signal: parsed.signal,
          });
        }),
    },
    {
      name: "schedule_get",
      description: "Retrieve the schedule identified by schedule name.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Schedule_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Schedule> =>
          client.getSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            scheduleName: parsed.scheduleName,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "schedule_update",
      description: "Update the description or enabled flag of the schedule identified by schedule name.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "Schedule_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Schedule> =>
          client.updateSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            scheduleName: parsed.scheduleName,
            body: parsed.body as ScheduleUpdateParameters,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "schedule_create_or_update",
      description: "Create a schedule with the supplied frequency, start time and optional advanced recurrence.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Schedule_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Schedule> =>
          client.createOrUpdateSchedule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            scheduleName: parsed.scheduleName,
            body: parsed.body as ScheduleCreateOrUpdateParameters,
            signal: parsed.signal,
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
