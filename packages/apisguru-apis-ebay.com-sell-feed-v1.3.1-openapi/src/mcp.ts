import { z } from "zod";
import {
  EbayFeedClient,
  type ClientOptions,
  type CreateInventoryTaskRequest,
  type CreateOrderTaskRequest,
  type CreateServiceMetricsTaskRequest,
  type CreateTaskRequest,
  type CreateUserScheduleRequest,
  type CustomerServiceMetricTaskCollection,
  type FileDownload,
  type InventoryTask,
  type InventoryTaskCollection,
  type JsonObject,
  type OrderTask,
  type OrderTaskCollection,
  type ScheduleTemplateCollection,
  type ScheduleTemplateResponse,
  type ServiceMetricsTask,
  type Task,
  type TaskCollection,
  type UpdateUserScheduleRequest,
  type UserScheduleCollection,
  type UserScheduleResponse,
} from "./client.js";

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const taskId = z.string().min(1).describe("eBay-assigned task identifier.");
const scheduleId = z.string().min(1).describe("eBay-assigned schedule identifier.");
const scheduleTemplateId = z.string().min(1).describe("eBay-assigned schedule template identifier.");

const dateRange = z
  .string()
  .min(1)
  .optional()
  .describe("UTC date range filter: yyyy-MM-ddThh:mm:ss.SSSZ..yyyy-MM-ddThh:mm:ss.SSSZ (maximum 90 days).");
const feedType = z
  .string()
  .min(1)
  .optional()
  .describe("Feed type, for example LMS_ORDER_REPORT, LMS_ACTIVE_INVENTORY_REPORT or CUSTOMER_SERVICE_METRICS_REPORT.");
const limit = z.string().min(1).optional().describe("Maximum number of records per page (default 10, maximum 500).");
const offset = z.string().min(1).optional().describe("Zero-based index of the first record to return (default 0).");
const lookBackDays = z
  .string()
  .min(1)
  .optional()
  .describe("Number of previous days to search (1-90, default 7). Do not combine with date_range.");
const scheduleIdQuery = z
  .string()
  .min(1)
  .optional()
  .describe("Schedule identifier. Do not combine with feed_type.");

export const FeedQueryInput = z
  .object({ date_range: dateRange, feed_type: feedType, limit, look_back_days: lookBackDays, offset, schedule_id: scheduleIdQuery })
  .strict();

export const CustomerServiceMetricQueryInput = z
  .object({ date_range: dateRange, feed_type: feedType, limit, look_back_days: lookBackDays, offset })
  .strict();

export const ScheduleQueryInput = z
  .object({ feed_type: z.string().min(1).describe("Feed type whose schedules or templates are listed."), limit, offset })
  .strict();

export const TaskIdInput = z.object({ taskId }).strict();
export const ScheduleIdInput = z.object({ scheduleId }).strict();

const dateRangeSchema = z.object({ from: z.string().min(1).optional(), to: z.string().min(1).optional() }).strict();

const serviceMetricsFilterSchema = z
  .object({
    customerServiceMetricType: z.string().min(1).optional(),
    evaluationMarketplaceId: z.string().min(1).optional(),
    listingCategories: z.array(z.string().min(1)).optional(),
    shippingRegions: z.array(z.string().min(1)).optional(),
  })
  .strict();

const inventoryFilterSchema = z.object({ listingFormat: z.string().min(1).optional() }).strict();

const orderFilterSchema = z
  .object({
    creationDateRange: dateRangeSchema.optional(),
    modifiedDateRange: dateRangeSchema.optional(),
    orderStatus: z.string().min(1).optional(),
  })
  .strict();

export const CreateTaskInput = z
  .object({ feedType: z.string().min(1).optional(), schemaVersion: z.string().min(1).optional() })
  .strict();

export const CreateInventoryTaskInput = z
  .object({
    feedType: z.string().min(1).optional(),
    filterCriteria: inventoryFilterSchema.optional(),
    schemaVersion: z.string().min(1).optional(),
  })
  .strict();

export const CreateOrderTaskInput = z
  .object({
    feedType: z.string().min(1).optional(),
    filterCriteria: orderFilterSchema.optional(),
    schemaVersion: z.string().min(1).optional(),
  })
  .strict();

export const CreateServiceMetricsTaskInput = z
  .object({
    feedType: z.string().min(1).optional(),
    filterCriteria: serviceMetricsFilterSchema.optional(),
    schemaVersion: z.string().min(1).optional(),
  })
  .strict();

export const CreateScheduleInput = z
  .object({
    feedType: z.string().min(1).optional(),
    preferredTriggerDayOfMonth: z.number().int().min(1).max(31).optional(),
    preferredTriggerDayOfWeek: z.string().min(1).optional(),
    preferredTriggerHour: z.string().min(1).optional(),
    scheduleEndDate: z.string().min(1).optional(),
    scheduleName: z.string().min(1).optional(),
    scheduleStartDate: z.string().min(1).optional(),
    scheduleTemplateId: z.string().min(1).optional(),
    schemaVersion: z.string().min(1).optional(),
  })
  .strict();

export const UpdateScheduleInput = z
  .object({
    preferredTriggerDayOfMonth: z.number().int().min(1).max(31).optional(),
    preferredTriggerDayOfWeek: z.string().min(1).optional(),
    preferredTriggerHour: z.string().min(1).optional(),
    scheduleEndDate: z.string().min(1).optional(),
    scheduleName: z.string().min(1).optional(),
    scheduleStartDate: z.string().min(1).optional(),
    schemaVersion: z.string().min(1).optional(),
  })
  .strict();

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly call: (client: EbayFeedClient, input: TInput) => Promise<TOutput>;
}

function makeTool<TInput, TOutput>(
  definition: ToolDefinition<TInput, TOutput>,
  options: ClientOptions = {}
): McpTool<TInput, TOutput> {
  const client = new EbayFeedClient(options);
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input: TInput) => definition.call(client, input),
  };
}

export function createGetCustomerServiceMetricTasksTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CustomerServiceMetricQueryInput>, CustomerServiceMetricTaskCollection> {
  return makeTool(
    {
      name: "get_customer_service_metric_tasks",
      description: "List customer service metric tasks, filtered by creation date range or look-back days.",
      method: "GET",
      path: "/customer_service_metric_task",
      operationId: "getCustomerServiceMetricTasks",
      inputSchema: CustomerServiceMetricQueryInput,
      call: (client, input) =>
        client.getCustomerServiceMetricTasks({
          date_range: input.date_range,
          feed_type: input.feed_type,
          limit: input.limit,
          look_back_days: input.look_back_days,
          offset: input.offset,
        }),
    },
    options
  );
}

export function createCreateCustomerServiceMetricTaskTool(
  options: ClientOptions = {}
): McpTool<{ acceptLanguage: string; body: z.infer<typeof CreateServiceMetricsTaskInput> }, void> {
  const inputSchema = z
    .object({
      acceptLanguage: z.string().min(1).describe("Natural language requested for the response, for example en-US."),
      body: CreateServiceMetricsTaskInput,
    })
    .strict();
  return makeTool(
    {
      name: "create_customer_service_metric_task",
      description: "Create a customer service metrics download task with filter criteria for the report.",
      method: "POST",
      path: "/customer_service_metric_task",
      operationId: "createCustomerServiceMetricTask",
      inputSchema,
      call: (client, input) =>
        client.createCustomerServiceMetricTask({
          acceptLanguage: input.acceptLanguage,
          body: input.body as CreateServiceMetricsTaskRequest,
        }),
    },
    options
  );
}

export function createGetCustomerServiceMetricTaskTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof TaskIdInput>, ServiceMetricsTask> {
  return makeTool(
    {
      name: "get_customer_service_metric_task",
      description: "Retrieve details and status for a single customer service metric task.",
      method: "GET",
      path: "/customer_service_metric_task/{task_id}",
      operationId: "getCustomerServiceMetricTask",
      inputSchema: TaskIdInput,
      call: (client, input) => client.getCustomerServiceMetricTask({ taskId: input.taskId }),
    },
    options
  );
}

export function createGetInventoryTasksTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FeedQueryInput>, InventoryTaskCollection> {
  return makeTool(
    {
      name: "get_inventory_tasks",
      description: "Search inventory tasks of a given feed type with date filters and pagination.",
      method: "GET",
      path: "/inventory_task",
      operationId: "getInventoryTasks",
      inputSchema: FeedQueryInput,
      call: (client, input) => client.getInventoryTasks(input),
    },
    options
  );
}

export function createCreateInventoryTaskTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateInventoryTaskInput>, void> {
  return makeTool(
    {
      name: "create_inventory_task",
      description: "Create an inventory download task, such as the Active Inventory Report, for a feed type.",
      method: "POST",
      path: "/inventory_task",
      operationId: "createInventoryTask",
      inputSchema: CreateInventoryTaskInput,
      call: (client, input) => client.createInventoryTask(input as CreateInventoryTaskRequest),
    },
    options
  );
}

export function createGetInventoryTaskTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof TaskIdInput>, InventoryTask> {
  return makeTool(
    {
      name: "get_inventory_task",
      description: "Retrieve the status and details of a specific inventory task.",
      method: "GET",
      path: "/inventory_task/{task_id}",
      operationId: "getInventoryTask",
      inputSchema: TaskIdInput,
      call: (client, input) => client.getInventoryTask({ taskId: input.taskId }),
    },
    options
  );
}

export function createGetOrderTasksTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FeedQueryInput>, OrderTaskCollection> {
  return makeTool(
    {
      name: "get_order_tasks",
      description: "List order tasks for a feed type or schedule, filtered by date range or look-back days.",
      method: "GET",
      path: "/order_task",
      operationId: "getOrderTasks",
      inputSchema: FeedQueryInput,
      call: (client, input) => client.getOrderTasks(input),
    },
    options
  );
}

export function createCreateOrderTaskTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateOrderTaskInput>, void> {
  return makeTool(
    {
      name: "create_order_task",
      description: "Create an order download task with filter criteria for the order report.",
      method: "POST",
      path: "/order_task",
      operationId: "createOrderTask",
      inputSchema: CreateOrderTaskInput,
      call: (client, input) => client.createOrderTask(input as CreateOrderTaskRequest),
    },
    options
  );
}

export function createGetOrderTaskTool(options: ClientOptions = {}): McpTool<z.infer<typeof TaskIdInput>, OrderTask> {
  return makeTool(
    {
      name: "get_order_task",
      description: "Retrieve the status and details of a specific order task.",
      method: "GET",
      path: "/order_task/{task_id}",
      operationId: "getOrderTask",
      inputSchema: TaskIdInput,
      call: (client, input) => client.getOrderTask({ taskId: input.taskId }),
    },
    options
  );
}

export function createGetSchedulesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ScheduleQueryInput>, UserScheduleCollection> {
  return makeTool(
    {
      name: "get_schedules",
      description: "List all schedules for a feed type, including their status and configuration.",
      method: "GET",
      path: "/schedule",
      operationId: "getSchedules",
      inputSchema: ScheduleQueryInput,
      call: (client, input) => client.getSchedules(input),
    },
    options
  );
}

export function createCreateScheduleTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateScheduleInput>, void> {
  return makeTool(
    {
      name: "create_schedule",
      description: "Create a schedule that periodically generates a report for the template feed type.",
      method: "POST",
      path: "/schedule",
      operationId: "createSchedule",
      inputSchema: CreateScheduleInput,
      call: (client, input) => client.createSchedule(input as CreateUserScheduleRequest),
    },
    options
  );
}

export function createDeleteScheduleTool(options: ClientOptions = {}): McpTool<z.infer<typeof ScheduleIdInput>, void> {
  return makeTool(
    {
      name: "delete_schedule",
      description: "Delete an existing schedule by its schedule identifier.",
      method: "DELETE",
      path: "/schedule/{schedule_id}",
      operationId: "deleteSchedule",
      inputSchema: ScheduleIdInput,
      call: (client, input) => client.deleteSchedule({ scheduleId: input.scheduleId }),
    },
    options
  );
}

export function createGetScheduleTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ScheduleIdInput>, UserScheduleResponse> {
  return makeTool(
    {
      name: "get_schedule",
      description: "Retrieve the details and status of a specific schedule.",
      method: "GET",
      path: "/schedule/{schedule_id}",
      operationId: "getSchedule",
      inputSchema: ScheduleIdInput,
      call: (client, input) => client.getSchedule({ scheduleId: input.scheduleId }),
    },
    options
  );
}

export function createUpdateScheduleTool(
  options: ClientOptions = {}
): McpTool<{ scheduleId: string; body: z.infer<typeof UpdateScheduleInput> }, void> {
  const inputSchema = z.object({ scheduleId, body: UpdateScheduleInput }).strict();
  return makeTool(
    {
      name: "update_schedule",
      description: "Update the configuration of an existing schedule.",
      method: "PUT",
      path: "/schedule/{schedule_id}",
      operationId: "updateSchedule",
      inputSchema,
      call: (client, input) =>
        client.updateSchedule({ scheduleId: input.scheduleId, body: input.body as UpdateUserScheduleRequest }),
    },
    options
  );
}

export function createGetLatestResultFileTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ScheduleIdInput>, FileDownload> {
  return makeTool(
    {
      name: "get_latest_result_file",
      description: "Download the latest result file generated by a schedule.",
      method: "GET",
      path: "/schedule/{schedule_id}/download_result_file",
      operationId: "getLatestResultFile",
      inputSchema: ScheduleIdInput,
      call: (client, input) => client.getLatestResultFile({ scheduleId: input.scheduleId }),
    },
    options
  );
}

export function createGetScheduleTemplatesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ScheduleQueryInput>, ScheduleTemplateCollection> {
  return makeTool(
    {
      name: "get_schedule_templates",
      description: "List the available schedule templates for a feed type with pagination.",
      method: "GET",
      path: "/schedule_template",
      operationId: "getScheduleTemplates",
      inputSchema: ScheduleQueryInput,
      call: (client, input) => client.getScheduleTemplates(input),
    },
    options
  );
}

export function createGetScheduleTemplateTool(
  options: ClientOptions = {}
): McpTool<{ scheduleTemplateId: string }, ScheduleTemplateResponse> {
  const inputSchema = z.object({ scheduleTemplateId }).strict();
  return makeTool(
    {
      name: "get_schedule_template",
      description: "Retrieve the details of a single schedule template.",
      method: "GET",
      path: "/schedule_template/{schedule_template_id}",
      operationId: "getScheduleTemplate",
      inputSchema,
      call: (client, input) => client.getScheduleTemplate({ scheduleTemplateId: input.scheduleTemplateId }),
    },
    options
  );
}

export function createGetTasksTool(options: ClientOptions = {}): McpTool<z.infer<typeof FeedQueryInput>, TaskCollection> {
  return makeTool(
    {
      name: "get_tasks",
      description: "List tasks by feed type or schedule with date filters and pagination.",
      method: "GET",
      path: "/task",
      operationId: "getTasks",
      inputSchema: FeedQueryInput,
      call: (client, input) => client.getTasks(input),
    },
    options
  );
}

export function createCreateTaskTool(
  options: ClientOptions = {}
): McpTool<{ body: z.infer<typeof CreateTaskInput>; marketplaceId?: string }, void> {
  const inputSchema = z
    .object({
      body: CreateTaskInput,
      marketplaceId: z.string().min(1).optional().describe("Value for the X-EBAY-C-MARKETPLACE-ID header."),
    })
    .strict();
  return makeTool(
    {
      name: "create_task",
      description: "Create an upload or download task for a feed type and schema version.",
      method: "POST",
      path: "/task",
      operationId: "createTask",
      inputSchema,
      call: (client, input) =>
        client.createTask({ body: input.body as CreateTaskRequest, marketplaceId: input.marketplaceId }),
    },
    options
  );
}

export function createGetTaskTool(options: ClientOptions = {}): McpTool<z.infer<typeof TaskIdInput>, Task> {
  return makeTool(
    {
      name: "get_task",
      description: "Retrieve the status and details of a specific task.",
      method: "GET",
      path: "/task/{task_id}",
      operationId: "getTask",
      inputSchema: TaskIdInput,
      call: (client, input) => client.getTask({ taskId: input.taskId }),
    },
    options
  );
}

export function createGetInputFileTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof TaskIdInput>, FileDownload> {
  return makeTool(
    {
      name: "get_input_file",
      description: "Download the input file previously uploaded for a task.",
      method: "GET",
      path: "/task/{task_id}/download_input_file",
      operationId: "getInputFile",
      inputSchema: TaskIdInput,
      call: (client, input) => client.getInputFile({ taskId: input.taskId }),
    },
    options
  );
}

export function createGetResultFileTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof TaskIdInput>, FileDownload> {
  return makeTool(
    {
      name: "get_result_file",
      description: "Download the result file generated for a completed task.",
      method: "GET",
      path: "/task/{task_id}/download_result_file",
      operationId: "getResultFile",
      inputSchema: TaskIdInput,
      call: (client, input) => client.getResultFile({ taskId: input.taskId }),
    },
    options
  );
}

export function createUploadFileTool(
  options: ClientOptions = {}
): McpTool<{ taskId: string; fileName?: string; content: string }, JsonObject> {
  const inputSchema = z
    .object({
      taskId,
      fileName: z.string().min(1).optional().describe("Name of the uploaded file, including its extension."),
      content: z.string().describe("Raw file content to upload."),
    })
    .strict();
  return makeTool(
    {
      name: "upload_file",
      description: "Upload an input file for a task so the feed begins processing.",
      method: "POST",
      path: "/task/{task_id}/upload_file",
      operationId: "uploadFile",
      inputSchema,
      call: (client, input) =>
        client.uploadFile({ taskId: input.taskId, file: new Blob([input.content]), fileName: input.fileName }),
    },
    options
  );
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetCustomerServiceMetricTasksTool() as McpTool<unknown, unknown>,
  createCreateCustomerServiceMetricTaskTool() as McpTool<unknown, unknown>,
  createGetCustomerServiceMetricTaskTool() as McpTool<unknown, unknown>,
  createGetInventoryTasksTool() as McpTool<unknown, unknown>,
  createCreateInventoryTaskTool() as McpTool<unknown, unknown>,
  createGetInventoryTaskTool() as McpTool<unknown, unknown>,
  createGetOrderTasksTool() as McpTool<unknown, unknown>,
  createCreateOrderTaskTool() as McpTool<unknown, unknown>,
  createGetOrderTaskTool() as McpTool<unknown, unknown>,
  createGetSchedulesTool() as McpTool<unknown, unknown>,
  createCreateScheduleTool() as McpTool<unknown, unknown>,
  createDeleteScheduleTool() as McpTool<unknown, unknown>,
  createGetScheduleTool() as McpTool<unknown, unknown>,
  createUpdateScheduleTool() as McpTool<unknown, unknown>,
  createGetLatestResultFileTool() as McpTool<unknown, unknown>,
  createGetScheduleTemplatesTool() as McpTool<unknown, unknown>,
  createGetScheduleTemplateTool() as McpTool<unknown, unknown>,
  createGetTasksTool() as McpTool<unknown, unknown>,
  createCreateTaskTool() as McpTool<unknown, unknown>,
  createGetTaskTool() as McpTool<unknown, unknown>,
  createGetInputFileTool() as McpTool<unknown, unknown>,
  createGetResultFileTool() as McpTool<unknown, unknown>,
  createUploadFileTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
