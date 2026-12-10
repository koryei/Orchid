import { z } from "zod";
import {
  ApiError,
  LOGGERS_PATH,
  LOGGER_PATH,
  OrchidClient,
  type ClientOptions,
  type LoggerCollection,
  type LoggerContract,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-13";
const SERVER_VERSION = "2021-04-01-preview";

const pathParams = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const loggerParams = {
  ...pathParams,
  loggerId: z.string().min(1).describe("Logger identifier"),
};

const loggerCredentials = z
  .record(z.string(), z.string())
  .describe("Logger credentials, e.g. an Event Hub connection string");

const listSchema = z
  .object({
    ...pathParams,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().nonnegative().optional().describe("Maximum number of entries to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
  })
  .strict();

const getEntityTagSchema = z.object({ ...loggerParams }).strict();

const getSchema = z.object({ ...loggerParams }).strict();

const createOrUpdateSchema = z
  .object({
    ...loggerParams,
    ifMatch: z.string().min(1).optional().describe("ETag precondition sent as If-Match"),
    loggerType: z.string().min(1).optional().describe("Logger type, e.g. azureEventHub"),
    description: z.string().optional().describe("Logger description"),
    credentials: loggerCredentials.optional(),
    isBuffered: z.boolean().optional().describe("Whether the logger buffers events"),
    resourceId: z.string().min(1).optional().describe("Azure resource id of the logger target"),
  })
  .strict();

const updateSchema = z
  .object({
    ...loggerParams,
    ifMatch: z.string().min(1).describe("ETag precondition sent as If-Match"),
    loggerType: z.string().min(1).optional().describe("Logger type, e.g. azureEventHub"),
    description: z.string().optional().describe("Logger description"),
    credentials: loggerCredentials.optional(),
    isBuffered: z.boolean().optional().describe("Whether the logger buffers events"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...loggerParams,
    ifMatch: z.string().min(1).describe("ETag precondition sent as If-Match"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function conditionalFields(parsed: {
  loggerType?: string;
  description?: string;
  credentials?: Record<string, string>;
  isBuffered?: boolean;
  resourceId?: string;
}): LoggerContract["properties"] {
  const properties: {
    loggerType?: string;
    description?: string;
    credentials?: Record<string, string>;
    isBuffered?: boolean;
    resourceId?: string;
  } = {};
  if (parsed.loggerType !== undefined) properties.loggerType = parsed.loggerType;
  if (parsed.description !== undefined) properties.description = parsed.description;
  if (parsed.credentials !== undefined) properties.credentials = parsed.credentials;
  if (parsed.isBuffered !== undefined) properties.isBuffered = parsed.isBuffered;
  if (parsed.resourceId !== undefined) properties.resourceId = parsed.resourceId;
  return properties;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "logger_list_by_service",
      description: "Lists a collection of loggers in the specified API Management service instance.",
      method: "GET",
      path: LOGGERS_PATH,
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
      description: "Gets the entity state (ETag) version of the logger specified by its identifier.",
      method: "HEAD",
      path: LOGGER_PATH,
      operationId: "Logger_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<string> => {
          const etag = await client.getLoggerEntityTag(parsed);
          return etag ?? "";
        }),
    },
    {
      name: "logger_get",
      description: "Gets the details of the logger specified by its identifier.",
      method: "GET",
      path: LOGGER_PATH,
      operationId: "Logger_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LoggerContract> => client.getLogger(parsed)),
    },
    {
      name: "logger_create_or_update",
      description: "Creates or updates a logger in the API Management service.",
      method: "PUT",
      path: LOGGER_PATH,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<LoggerContract> =>
          client.createOrUpdateLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { properties: conditionalFields(parsed) },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "logger_update",
      description: "Updates an existing logger; requires the current ETag as If-Match.",
      method: "PATCH",
      path: LOGGER_PATH,
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<LoggerContract> =>
          client.updateLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            {
              properties: {
                loggerType: parsed.loggerType,
                description: parsed.description,
                credentials: parsed.credentials,
                isBuffered: parsed.isBuffered,
              },
            },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "logger_delete",
      description: "Deletes the specified logger; requires the current ETag as If-Match.",
      method: "DELETE",
      path: LOGGER_PATH,
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { ifMatch: parsed.ifMatch }
          );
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
