import { z } from "zod";
import {
  LoggerClient,
  type ClientOptions,
  type LoggerCollection,
  type LoggerContract,
  type LoggerUpdateContract,
  type ResponseMeta,
} from "./client.js";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_PATH = `${SERVICE_PATH}/{loggerId}`;

export const ServiceScopeInput = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("Azure resource group containing the API Management service."),
    serviceName: z.string().min(1).describe("API Management service instance name."),
  })
  .strict();

export const ListLoggersInput = ServiceScopeInput.extend({
  filter: z.string().min(1).optional().describe("OData filter, for example name eq 'my-logger'."),
  top: z.number().int().positive().optional().describe("Maximum number of records to return."),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
  apiVersion: z.string().min(1).optional().describe("Azure management API version, defaults to 2023-09-01-preview."),
}).strict();

export const LoggerScopeInput = ServiceScopeInput.extend({
  loggerId: z.string().min(1).describe("Logger identifier."),
  ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency."),
  apiVersion: z.string().min(1).optional().describe("Azure management API version, defaults to 2023-09-01-preview."),
}).strict();

export const LoggerBodyInput = LoggerScopeInput.extend({
  body: z
    .object({
      properties: z
        .object({
          loggerType: z.string().optional().describe("Logger type, for example azureEventHub."),
          description: z.string().optional().describe("Free form logger description."),
          credentials: z
            .object({
              name: z.string().optional().describe("Event Hub name."),
              connectionString: z.string().optional().describe("Event Hub connection string."),
            })
            .optional()
            .describe("Logger credentials."),
          isBuffered: z.boolean().optional().describe("Whether events are buffered before publishing."),
          resourceId: z.string().optional().describe("Resource identifier of the target resource."),
        })
        .optional(),
    })
    .describe("Logger contract payload."),
}).strict();

export const LoggerUpdateBodyInput = LoggerScopeInput.extend({
  body: z
    .object({
      properties: z
        .object({
          loggerType: z.string().optional(),
          description: z.string().optional(),
          credentials: z
            .object({ name: z.string().optional(), connectionString: z.string().optional() })
            .optional(),
          isBuffered: z.boolean().optional(),
        })
        .optional(),
    })
    .describe("Logger update payload."),
}).strict();

export type ListLoggersInput = z.infer<typeof ListLoggersInput>;
export type LoggerScopeInput = z.infer<typeof LoggerScopeInput>;
export type LoggerBodyInput = z.infer<typeof LoggerBodyInput>;
export type LoggerUpdateBodyInput = z.infer<typeof LoggerUpdateBodyInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createLoggerTools(
  options: ClientOptions = {}
): readonly McpTool<unknown, unknown>[] {
  const client = new LoggerClient(options);
  const listTool: McpTool<ListLoggersInput, LoggerCollection> = {
    name: "logger_list_by_service",
    description: "Lists a collection of loggers in the specified API Management service instance.",
    method: "GET",
    path: SERVICE_PATH,
    operationId: "Logger_ListByService",
    inputSchema: ListLoggersInput,
    handler: async (input) => client.listLoggers(ListLoggersInput.parse(input)),
  };
  const etagTool: McpTool<LoggerScopeInput, ResponseMeta> = {
    name: "logger_get_entity_tag",
    description: "Gets the entity state (ETag) version of the logger specified by its identifier.",
    method: "HEAD",
    path: LOGGER_PATH,
    operationId: "Logger_GetEntityTag",
    inputSchema: LoggerScopeInput,
    handler: async (input) => client.getEntityTag(LoggerScopeInput.parse(input)),
  };
  const getTool: McpTool<LoggerScopeInput, LoggerContract> = {
    name: "logger_get",
    description: "Gets the details of the logger specified by its identifier.",
    method: "GET",
    path: LOGGER_PATH,
    operationId: "Logger_Get",
    inputSchema: LoggerScopeInput,
    handler: async (input) => client.getLogger(LoggerScopeInput.parse(input)),
  };
  const createTool: McpTool<LoggerBodyInput, LoggerContract> = {
    name: "logger_create_or_update",
    description: "Creates or updates a logger in the API Management service instance.",
    method: "PUT",
    path: LOGGER_PATH,
    operationId: "Logger_CreateOrUpdate",
    inputSchema: LoggerBodyInput,
    handler: async (input) => {
      const parsed = LoggerBodyInput.parse(input);
      return client.createOrUpdateLogger(parsed, parsed.body as LoggerContract);
    },
  };
  const updateTool: McpTool<LoggerUpdateBodyInput, LoggerContract> = {
    name: "logger_update",
    description: "Updates an existing logger.",
    method: "PATCH",
    path: LOGGER_PATH,
    operationId: "Logger_Update",
    inputSchema: LoggerUpdateBodyInput,
    handler: async (input) => {
      const parsed = LoggerUpdateBodyInput.parse(input);
      return client.updateLogger(parsed, parsed.body as LoggerUpdateContract);
    },
  };
  const deleteTool: McpTool<LoggerScopeInput, void> = {
    name: "logger_delete",
    description: "Deletes the specified logger.",
    method: "DELETE",
    path: LOGGER_PATH,
    operationId: "Logger_Delete",
    inputSchema: LoggerScopeInput,
    handler: async (input) => client.deleteLogger(LoggerScopeInput.parse(input)),
  };
  return [listTool, etagTool, getTool, createTool, updateTool, deleteTool] as readonly McpTool<
    unknown,
    unknown
  >[];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createLoggerTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
