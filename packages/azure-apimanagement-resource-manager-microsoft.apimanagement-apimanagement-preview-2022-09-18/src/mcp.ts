import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LoggerCollection,
  type LoggerContract,
  type LoggerUpdateContract,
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

/** Semantic MCP server exposing every operation of the API Management Logger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-18";
const SERVER_VERSION = "2022-09-01-preview";

const LOGGER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_ITEM_PATH = `${LOGGER_PATH}/{loggerId}`;

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).optional().describe("Azure resource group name");
const serviceName = z.string().min(1).optional().describe("API Management service name");
const loggerId = z.string().min(1).describe("Logger identifier, unique in the service instance");
const ifMatch = z.string().min(1).describe("ETag of the entity, '*' to match any");

const loggerProperties = z
  .object({
    loggerType: z.string().optional().describe("Logger type, e.g. azureEventHub or applicationInsights"),
    description: z.string().optional(),
    credentials: z.record(z.string()).optional().describe("Logger credentials, e.g. connection strings"),
    isBuffered: z.boolean().optional(),
    resourceId: z.string().optional(),
  })
  .strict();

const loggerContract = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: loggerProperties.optional(),
  })
  .strict();

const loggerUpdateContract = z
  .object({
    properties: z
      .object({
        loggerType: z.string().optional(),
        description: z.string().optional(),
        credentials: z.record(z.string()).optional(),
        isBuffered: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter: z.string().optional().describe("OData filter, e.g. name eq 'logger'"),
    top: z.number().int().positive().optional().describe("Number of records per page"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const keySchema = z.object({ subscriptionId, resourceGroupName, serviceName, loggerId }).strict();
const getSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, loggerId, ifMatch: ifMatch.optional() })
  .strict();
const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    loggerId,
    body: loggerContract,
    ifMatch: ifMatch.optional(),
  })
  .strict();
const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    loggerId,
    body: loggerUpdateContract,
    ifMatch,
  })
  .strict();
const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, loggerId, ifMatch })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "logger_list_by_service",
      description:
        "Lists a collection of loggers in the specified API Management service instance, with optional OData filter and paging.",
      method: "GET",
      path: LOGGER_PATH,
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoggerCollection> =>
          client.listLoggersByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "logger_get_entity_tag",
      description: "Gets the entity state (ETag) version of a logger specified by its identifier.",
      method: "HEAD",
      path: LOGGER_ITEM_PATH,
      operationId: "Logger_GetEntityTag",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<string | null> =>
          client.getLoggerEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
          })
        ),
    },
    {
      name: "logger_get",
      description: "Gets the details of the logger specified by its identifier.",
      method: "GET",
      path: LOGGER_ITEM_PATH,
      operationId: "Logger_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LoggerContract> =>
          client.getLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "logger_create_or_update",
      description: "Creates or updates a logger in the API Management service instance.",
      method: "PUT",
      path: LOGGER_ITEM_PATH,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<LoggerContract> =>
          client.createOrUpdateLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            body: parsed.body as LoggerContract,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "logger_update",
      description: "Updates an existing logger, honoring the ETag precondition.",
      method: "PATCH",
      path: LOGGER_ITEM_PATH,
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<LoggerContract> =>
          client.updateLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            body: parsed.body as LoggerUpdateContract,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "logger_delete",
      description: "Deletes the specified logger from the API Management service instance.",
      method: "DELETE",
      path: LOGGER_ITEM_PATH,
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.deleteLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            ifMatch: parsed.ifMatch,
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
